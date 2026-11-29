import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type AdminPlayerSearchItem,
  searchAdminPlayers,
} from '../../player-api/playerPortalAdminPlayersClient';
import {
  type AdminTeamCapability,
  type AdminTeamPrincipal,
  addAdminTeamPrincipal,
  getAdminTeam,
  replaceAdminTeamCapabilities,
  setAdminTeamReceptionStaff,
} from '../../player-api/playerPortalAdminTeamClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { capabilityLabel } from '../../professor/deskLabels';
import { reasonHint, teamSaveProblem } from '../../professor/deskRules';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import {
  clearedNowText,
  diffLine,
  groupCapabilities,
  isRegisteredOperation,
  markedNowText,
  powersDiff,
  powersText,
  principalStatusLabel,
  teamFailureText,
} from '../../professor/team/teamView';
import '../../professor/admin.css';

type TeamLoad = 'loading' | 'ready' | 'error' | 'forbidden';
type Feedback = { tone: 'success' | 'error'; text: string } | null;

const REASON_MAX = 2000;
const LOADING_GATE = { status: 'loading', admin: null } as const;

function nameOf(name: string | null | undefined): string {
  const clean = name?.trim() ?? '';
  return clean === '' ? 'Treinador sem nome' : clean;
}

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  return feedback ? (
    <p className="pd-feedback" data-tone={feedback.tone}>
      {feedback.text}
    </p>
  ) : null;
}

/* ── EQUIPE: os cartões de quem está na equipe ───────────────────────────── */

export type TeamListProps = {
  principals: readonly AdminTeamPrincipal[];
  selectedId: string;
  /** durante um envio a escolha fica parada (a resposta volta para quem estava escolhido) */
  locked: boolean;
  /** quem acabou de entrar na equipe: o foco vai para o cartão dele (o formulário de adicionar some) */
  focusId: string | null;
  onSelect(principal: AdminTeamPrincipal): void;
};

export function TeamList({ principals, selectedId, locked, focusId, onSelect }: TeamListProps) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    if (focusId) refs.current.get(focusId)?.focus();
  }, [focusId]);
  return (
    <DeskPanel
      title="QUEM ESTÁ NA EQUIPE"
      note={principals.length === 1 ? '1 pessoa' : `${principals.length} pessoas`}
    >
      {principals.length === 0 ? (
        <p className="pd-empty">Nenhum administrador disponível.</p>
      ) : (
        <ul className="pd-team-people">
          {principals.map((principal) => {
            const status = principalStatusLabel(principal.status);
            return (
              <li key={principal.principalId}>
                <button
                  ref={(node) => {
                    if (node) refs.current.set(principal.principalId, node);
                    else refs.current.delete(principal.principalId);
                  }}
                  type="button"
                  className="pd-team-person"
                  aria-pressed={principal.principalId === selectedId}
                  aria-disabled={locked ? 'true' : undefined}
                  onClick={() => {
                    if (!locked) onSelect(principal);
                  }}
                >
                  <strong className="pd-wrap">{nameOf(principal.displayName)}</strong>
                  <span className="pd-team-person-line">
                    {principal.owner ? (
                      <span className="pd-seal">
                        <PlateText text="DONO · PROTEGIDO" />
                      </span>
                    ) : (
                      <span>{powersText(principal.capabilities.length)}</span>
                    )}
                    {principal.receptionStaff ? (
                      <span className="pd-seal">
                        <PlateText text="RECEPÇÃO" />
                      </span>
                    ) : null}
                    {status ? <span className="pd-team-off">{status}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </DeskPanel>
  );
}

/* ── PODERES do escolhido ────────────────────────────────────────────────── */

/** Computador (≥ 900px, a mesma linha do CSS): os grupos começam abertos; no celular, fechados. */
function wideScreen(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia?.('(min-width: 900px)').matches === true
  );
}

/**
 * Um grupo de poderes num <details> nativo com a contagem no resumo ("JOGADORES 2/15"). Abre uma vez, quando a busca
 * começa (o que casou fica à vista); depois quem manda é quem toca no resumo, e o estado segue sempre o DOM.
 */
function TeamGroup({
  category,
  count,
  searching,
  children,
}: {
  category: string;
  count: string;
  searching: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(() => searching || wideScreen());
  const [wasSearching, setWasSearching] = useState(searching);
  // a busca começou agora: abre uma vez, durante a renderização (sem um quadro fechado antes)
  if (searching !== wasSearching) {
    setWasSearching(searching);
    if (searching && !wasSearching) setOpen(true);
  }
  return (
    <details
      className="pd-team-group"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="pd-team-group-head">
        <span className="pd-field-label">
          <PlateText text={category} />
        </span>
        <span className="pd-hint pd-num">{count}</span>
      </summary>
      <fieldset className="pd-team-group-set">
        <legend className="pd-sr">{category}</legend>
        {children}
      </fieldset>
    </details>
  );
}

function CapabilityList({
  capabilities,
  draft,
  onToggle,
}: {
  capabilities: readonly AdminTeamCapability[];
  draft: ReadonlySet<string>;
  onToggle(key: string, on: boolean): void;
}) {
  return (
    <ul className="pd-team-caps">
      {capabilities.map((capability) => (
        <li key={capability.key}>
          <label className="pd-batch-player">
            <input
              type="checkbox"
              checked={draft.has(capability.key)}
              onChange={(event) => onToggle(capability.key, event.target.checked)}
            />
            <span className="pd-batch-player-text">{capabilityLabel(capability.key)}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Os poderes da categoria em cima; os tipos de operação ("Executar …") num subgrupo com uma linha de ajuda. */
function CapabilityGroupBody({
  capabilities,
  draft,
  helpId,
  onToggle,
}: {
  capabilities: readonly AdminTeamCapability[];
  draft: ReadonlySet<string>;
  helpId: string;
  onToggle(key: string, on: boolean): void;
}) {
  const powers = capabilities.filter((capability) => !isRegisteredOperation(capability.key));
  const operations = capabilities.filter((capability) => isRegisteredOperation(capability.key));
  return (
    <>
      {powers.length > 0 ? (
        <CapabilityList capabilities={powers} draft={draft} onToggle={onToggle} />
      ) : null}
      {operations.length > 0 ? (
        <fieldset className="pd-team-ops" aria-describedby={helpId}>
          <legend className="pd-team-ops-title">Operações registradas</legend>
          <p className="pd-hint pd-team-ops-help" id={helpId}>
            Tipos de operação que a auditoria registra, um por etapa feita.
          </p>
          <CapabilityList capabilities={operations} draft={draft} onToggle={onToggle} />
        </fieldset>
      ) : null}
    </>
  );
}

export type TeamPowersPanelProps = {
  selected: AdminTeamPrincipal | null;
  catalog: readonly AdminTeamCapability[];
  draft: ReadonlySet<string>;
  query: string;
  reason: string;
  saving: boolean;
  feedback: Feedback;
  onQuery(query: string): void;
  onToggle(key: string, on: boolean): void;
  /** marcar/limpar o que a busca encontrou (só existe com busca) */
  onApplyFound(on: boolean): void;
  onReason(reason: string): void;
  onSave(): void;
};

export function TeamPowersPanel({
  selected,
  catalog,
  draft,
  query,
  reason,
  saving,
  feedback,
  onQuery,
  onToggle,
  onApplyFound,
  onReason,
  onSave,
}: TeamPowersPanelProps) {
  const ids = useId();
  const hintId = `${ids}-hint`;
  const searching = query.trim() !== '';
  if (!selected) {
    return (
      <DeskPanel title="PODERES">
        <p className="pd-empty">Escolha uma pessoa da equipe para ver os poderes.</p>
      </DeskPanel>
    );
  }
  const groups = groupCapabilities(catalog, query);
  const marked = catalog.filter((capability) => draft.has(capability.key)).length;
  return (
    <DeskPanel
      title="PODERES"
      {...(selected.owner ? {} : { note: 'Marque exatamente o que esta pessoa pode fazer.' })}
    >
      <p className="pd-team-who pd-wrap">
        <strong>{nameOf(selected.displayName)}</strong>
        {selected.owner ? (
          <span className="pd-seal">
            <PlateText text="DONO" />
          </span>
        ) : (
          <span className="pd-hint pd-num">{`${marked} de ${catalog.length} marcados`}</span>
        )}
      </p>
      {selected.owner ? (
        <div className="pd-phrase">
          <p className="pd-team-protected">Donos são protegidos.</p>
          <p className="pd-hint">
            Os poderes deste dono não podem ser reduzidos ou alterados por esta interface.
          </p>
        </div>
      ) : (
        <fieldset
          className="pd-batch-set"
          aria-disabled={saving ? 'true' : undefined}
          inert={saving || undefined}
        >
          <legend className="pd-sr">Poderes de {nameOf(selected.displayName)}</legend>
          <div className="pd-team-tools">
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="BUSCAR PODER" />
              </span>
              <input
                className="pd-input"
                type="search"
                value={query}
                maxLength={80}
                placeholder="Ex.: auditoria"
                onChange={(event) => onQuery(event.target.value)}
              />
            </label>
            {/* só com busca: aí os grupos abrem e "encontrados" é o que está à vista */}
            {searching && groups.length > 0 ? (
              <div className="pd-team-tool-buttons">
                <button type="button" className="pd-btn" onClick={() => onApplyFound(true)}>
                  <PlateText text="MARCAR ENCONTRADOS" />
                </button>
                <button type="button" className="pd-btn" onClick={() => onApplyFound(false)}>
                  <PlateText text="LIMPAR ENCONTRADOS" />
                </button>
              </div>
            ) : null}
          </div>

          {groups.length === 0 ? (
            <p className="pd-empty">Nenhum poder com esse nome.</p>
          ) : (
            <div className="pd-team-groups">
              {groups.map((group) => (
                <TeamGroup
                  key={group.category}
                  category={group.category}
                  count={`${group.capabilities.filter((capability) => draft.has(capability.key)).length}/${group.capabilities.length}`}
                  searching={searching}
                >
                  <CapabilityGroupBody
                    capabilities={group.capabilities}
                    draft={draft}
                    helpId={`${ids}-ops-${group.capabilities[0]?.key ?? 'grupo'}`}
                    onToggle={onToggle}
                  />
                </TeamGroup>
              ))}
            </div>
          )}

          <label className="pd-field">
            <span className="pd-field-label">
              <PlateText text="MOTIVO" />
            </span>
            <textarea
              className="pd-input pd-textarea"
              value={reason}
              maxLength={REASON_MAX}
              rows={4}
              placeholder="Motivo da alteração de permissões"
              aria-describedby={hintId}
              readOnly={saving}
              onChange={(event) => onReason(event.target.value)}
            />
            <span className="pd-hint" id={hintId}>
              {reasonHint(reason, 1, REASON_MAX)}
            </span>
          </label>
        </fieldset>
      )}
      {selected.owner ? null : (
        <div className="pd-adjust-actions pd-batch-actions">
          <button
            type="button"
            className="pd-btn pd-btn-go"
            aria-disabled={saving ? 'true' : undefined}
            onClick={onSave}
          >
            <PlateText text={saving ? 'SALVANDO…' : 'SALVAR PODERES'} />
          </button>
        </div>
      )}
      <FeedbackLine feedback={feedback} />
    </DeskPanel>
  );
}

/* ── RECEPÇÃO do escolhido ───────────────────────────────────────────────── */

export type TeamReceptionPanelProps = {
  selected: AdminTeamPrincipal;
  reason: string;
  saving: boolean;
  feedback: Feedback;
  onReason(reason: string): void;
  onToggle(): void;
};

export function TeamReceptionPanel({
  selected,
  reason,
  saving,
  feedback,
  onReason,
  onToggle,
}: TeamReceptionPanelProps) {
  const ids = useId();
  const hintId = `${ids}-hint`;
  const inside = selected.receptionStaff;
  return (
    <DeskPanel title="RECEPÇÃO">
      <p className="pd-team-who">
        <strong>{inside ? 'Atende a Recepção.' : 'Fora da Recepção.'}</strong>{' '}
        <span className="pd-hint">
          {inside ? 'Recebe as menções de fichas para revisão.' : 'Não recebe fichas para revisão.'}
        </span>
      </p>
      <label className="pd-field">
        <span className="pd-field-label">
          <PlateText text="MOTIVO" />
        </span>
        <textarea
          className="pd-input pd-textarea"
          value={reason}
          maxLength={REASON_MAX}
          rows={3}
          placeholder="Motivo da alteração da Recepção"
          aria-describedby={hintId}
          readOnly={saving}
          onChange={(event) => onReason(event.target.value)}
        />
        <span className="pd-hint" id={hintId}>
          {reasonHint(reason, 1, REASON_MAX)}
        </span>
      </label>
      <div className="pd-adjust-actions pd-batch-actions">
        <button
          type="button"
          className={inside ? 'pd-btn pd-btn-danger' : 'pd-btn pd-btn-go'}
          aria-disabled={saving ? 'true' : undefined}
          onClick={onToggle}
        >
          <PlateText
            text={saving ? 'SALVANDO…' : inside ? 'TIRAR DA RECEPÇÃO' : 'INCLUIR NA RECEPÇÃO'}
          />
        </button>
      </div>
      <FeedbackLine feedback={feedback} />
    </DeskPanel>
  );
}

/* ── ADICIONAR À EQUIPE ──────────────────────────────────────────────────── */

export type TeamAddPanelProps = {
  query: string;
  results: readonly AdminPlayerSearchItem[];
  playerId: string;
  reception: boolean;
  reason: string;
  busy: 'searching' | 'saving' | null;
  feedback: Feedback;
  onQuery(query: string): void;
  onSearch(event: FormEvent<HTMLFormElement>): void;
  onPick(playerId: string): void;
  onReception(on: boolean): void;
  onReason(reason: string): void;
  onAdd(): void;
};

export function TeamAddPanel({
  query,
  results,
  playerId,
  reception,
  reason,
  busy,
  feedback,
  onQuery,
  onSearch,
  onPick,
  onReception,
  onReason,
  onAdd,
}: TeamAddPanelProps) {
  const ids = useId();
  const hintId = `${ids}-hint`;
  const saving = busy === 'saving';
  return (
    <DeskPanel title="ADICIONAR À EQUIPE" note="Só jogadores aprovados. Entra sem nenhum poder.">
      <form className="pd-batch-search" onSubmit={onSearch}>
        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="BUSCAR TREINADOR" />
          </span>
          <input
            className="pd-input"
            type="search"
            value={query}
            maxLength={80}
            placeholder="Nome do treinador"
            readOnly={saving}
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
        <button
          className="pd-btn pd-btn-go"
          type="submit"
          aria-disabled={busy !== null ? 'true' : undefined}
        >
          <PlateText text={busy === 'searching' ? 'BUSCANDO…' : 'BUSCAR'} />
        </button>
      </form>

      {results.length > 0 ? (
        <fieldset
          className="pd-batch-set pd-team-add"
          aria-disabled={saving ? 'true' : undefined}
          inert={saving || undefined}
        >
          <legend className="pd-sr">Novo administrador</legend>
          <fieldset className="pd-choice">
            <legend className="pd-field-label">
              <PlateText text="JOGADOR" />
            </legend>
            <ul className="pd-batch-players">
              {results.map((player) => (
                <li key={player.playerId}>
                  <label className="pd-batch-player">
                    <input
                      type="radio"
                      name={`${ids}-player`}
                      checked={player.playerId === playerId}
                      onChange={() => onPick(player.playerId)}
                    />
                    <span className="pd-batch-player-text">
                      <strong>{nameOf(player.trainerName)}</strong>
                      <span className="pd-batch-player-note">Nv. {player.trainerLevel}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <label className="pd-batch-player pd-team-check">
            <input
              type="checkbox"
              checked={reception}
              onChange={(event) => onReception(event.target.checked)}
            />
            <span className="pd-batch-player-text">Também atender fichas da Recepção</span>
          </label>
          <label className="pd-field">
            <span className="pd-field-label">
              <PlateText text="MOTIVO" />
            </span>
            <textarea
              className="pd-input pd-textarea"
              value={reason}
              maxLength={REASON_MAX}
              rows={3}
              placeholder="Motivo para adicionar este administrador"
              aria-describedby={hintId}
              readOnly={saving}
              onChange={(event) => onReason(event.target.value)}
            />
            <span className="pd-hint" id={hintId}>
              {reasonHint(reason, 1, REASON_MAX)}
            </span>
          </label>
          <div className="pd-adjust-actions">
            <button
              type="button"
              className="pd-btn pd-btn-go"
              aria-disabled={saving ? 'true' : undefined}
              onClick={onAdd}
            >
              <PlateText text={saving ? 'ADICIONANDO…' : 'ADICIONAR'} />
            </button>
          </div>
        </fieldset>
      ) : null}
      <FeedbackLine feedback={feedback} />
    </DeskPanel>
  );
}

/* ── a página ────────────────────────────────────────────────────────────── */

type ConfirmDraft =
  | {
      kind: 'save';
      principal: AdminTeamPrincipal;
      capabilities: string[];
      reason: string;
      added: string;
      removed: string;
    }
  | { kind: 'add'; playerId: string; name: string; reception: boolean; reason: string }
  | { kind: 'reception'; principal: AdminTeamPrincipal; reason: string };

type Busy = 'save' | 'add' | 'reception' | null;

/** O estado e os pedidos da página; mora dentro da mesa para anunciar na região única dela. */
function TeamDesk({
  initialPrincipals,
  catalog,
}: {
  initialPrincipals: AdminTeamPrincipal[];
  catalog: AdminTeamCapability[];
}) {
  const announce = useDeskAnnounce();
  const [principals, setPrincipals] = useState(initialPrincipals);
  const firstSelected =
    initialPrincipals.find((principal) => !principal.owner) ?? initialPrincipals[0];
  const [selectedId, setSelectedId] = useState(firstSelected?.principalId ?? '');
  const [draft, setDraft] = useState<Set<string>>(() => new Set(firstSelected?.capabilities ?? []));
  const [query, setQuery] = useState('');
  const [reason, setReason] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<Feedback>(null);
  const [addQuery, setAddQuery] = useState('');
  const [addResults, setAddResults] = useState<AdminPlayerSearchItem[]>([]);
  const [addPlayerId, setAddPlayerId] = useState('');
  const [addReception, setAddReception] = useState(false);
  const [addReason, setAddReason] = useState('');
  const [searching, setSearching] = useState(false);
  const [addFeedback, setAddFeedback] = useState<Feedback>(null);
  const [staffReason, setStaffReason] = useState('');
  const [staffFeedback, setStaffFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [confirm, setConfirm] = useState<ConfirmDraft | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  // um envio por SIM: a trava nasce no primeiro uso e abre quando a resposta chega
  const sendLatch = useRef<ActionLatch | null>(null);

  const selected = principals.find((principal) => principal.principalId === selectedId) ?? null;

  const say = (set: (feedback: Feedback) => void, tone: 'success' | 'error', text: string) => {
    set({ tone, text });
    announce(text);
  };

  const selectPrincipal = (principal: AdminTeamPrincipal) => {
    if (busy !== null) return;
    setSelectedId(principal.principalId);
    setDraft(new Set(principal.capabilities));
    setConfirm(null);
    setSaveFeedback(null);
    setStaffFeedback(null);
  };

  const editDraft = (change: (next: Set<string>) => void) => {
    if (busy !== null || !selected || selected.owner) return;
    setDraft((current) => {
      const next = new Set(current);
      change(next);
      return next;
    });
    setSaveFeedback(null);
  };

  // marcar/limpar em massa só existe com busca: vale para o que ela encontrou (os grupos abertos), e a região única
  // diz quantos poderes ficaram marcados no total
  const applyFound = (enabled: boolean) => {
    if (busy !== null || !selected || selected.owner || query.trim() === '') return;
    const foundKeys = groupCapabilities(catalog, query).flatMap((group) =>
      group.capabilities.map((capability) => capability.key),
    );
    const next = new Set(draft);
    for (const key of foundKeys) {
      if (enabled) next.add(key);
      else next.delete(key);
    }
    setDraft(next);
    setSaveFeedback(null);
    const total = catalog.filter((capability) => next.has(capability.key)).length;
    announce(enabled ? markedNowText(total) : clearedNowText(total));
  };

  /* poderes */

  const openSave = () => {
    if (busy !== null) return;
    const problem = teamSaveProblem({ selectedOwner: selected ? selected.owner : null, reason });
    if (problem !== null || !selected) {
      say(setSaveFeedback, 'error', problem ?? 'Informe o motivo da alteração.');
      return;
    }
    const diff = powersDiff(selected.capabilities, draft);
    setConfirm({
      kind: 'save',
      principal: selected,
      capabilities: [...draft].sort(),
      reason: reason.trim(),
      added: diffLine(diff.added),
      removed: diffLine(diff.removed),
    });
  };

  const save = async (selected: AdminTeamPrincipal, draft: ReadonlySet<string>, reason: string) => {
    setBusy('save');
    setSaveFeedback(null);
    try {
      const result = await replaceAdminTeamCapabilities({
        principalId: selected.principalId,
        capabilities: [...draft].sort(),
        reason: reason.trim(),
        expectedRevision: selected.revision,
      });
      if (result.status !== 'ok') {
        say(setSaveFeedback, 'error', teamFailureText('save', result));
        return;
      }
      setPrincipals((current) =>
        current.map((principal) =>
          principal.principalId === result.principal.principalId ? result.principal : principal,
        ),
      );
      setDraft(new Set(result.principal.capabilities));
      setReason('');
      say(setSaveFeedback, 'success', 'Permissões atualizadas e registradas na auditoria.');
    } catch {
      say(setSaveFeedback, 'error', 'Falha ao atualizar as permissões.');
    } finally {
      setBusy(null);
    }
  };

  /* adicionar */

  const searchPlayersForAdmin = async (event: FormEvent) => {
    event.preventDefault();
    if (searching || busy !== null) return;
    const query = addQuery.trim();
    if (!query) {
      say(setAddFeedback, 'error', 'Digite o nome do treinador.');
      return;
    }
    setSearching(true);
    setAddFeedback(null);
    // a lista vai mudar: um rascunho de adicionar aberto deixa de valer
    setConfirm((current) => (current?.kind === 'add' ? null : current));
    try {
      const result = await searchAdminPlayers({ query, status: 'ACTIVE', limit: 20 });
      if (result.status !== 'ok') {
        setAddResults([]);
        setAddPlayerId('');
        say(setAddFeedback, 'error', 'Não foi possível consultar os jogadores.');
        return;
      }
      const existingNames = new Set(
        principals.map((principal) => principal.displayName.toLocaleLowerCase('pt-BR')),
      );
      const candidates = result.players.filter(
        (player) =>
          player.trainerName && !existingNames.has(player.trainerName.toLocaleLowerCase('pt-BR')),
      );
      setAddResults(candidates);
      setAddPlayerId(candidates[0]?.playerId ?? '');
      if (candidates.length) {
        announce(
          candidates.length === 1
            ? '1 jogador encontrado.'
            : `${candidates.length} jogadores encontrados.`,
        );
      } else {
        say(setAddFeedback, 'error', 'Nenhum jogador aprovado disponível para adicionar.');
      }
    } catch {
      setAddResults([]);
      setAddPlayerId('');
      say(setAddFeedback, 'error', 'Falha ao buscar jogadores.');
    } finally {
      setSearching(false);
    }
  };

  const openAdd = () => {
    if (busy !== null || searching) return;
    const player = addResults.find((candidate) => candidate.playerId === addPlayerId);
    if (!addPlayerId || !player || !addReason.trim()) {
      say(
        setAddFeedback,
        'error',
        !addPlayerId || !player ? 'Escolha um jogador aprovado.' : 'Informe o motivo.',
      );
      return;
    }
    setConfirm({
      kind: 'add',
      playerId: addPlayerId,
      name: nameOf(player.trainerName),
      reception: addReception,
      reason: addReason.trim(),
    });
  };

  const addAdmin = async (addPlayerId: string, addReception: boolean, addReason: string) => {
    setBusy('add');
    setAddFeedback(null);
    try {
      const result = await addAdminTeamPrincipal({
        playerId: addPlayerId,
        capabilities: [],
        reason: addReason.trim(),
        receptionStaff: addReception,
      });
      if (result.status !== 'ok') {
        say(setAddFeedback, 'error', teamFailureText('add', result));
        return;
      }
      setPrincipals((current) => [...current, result.principal]);
      setSelectedId(result.principal.principalId);
      setDraft(new Set(result.principal.capabilities));
      setSaveFeedback(null);
      setStaffFeedback(null);
      setAddQuery('');
      setAddResults([]);
      setAddPlayerId('');
      setAddReception(false);
      setAddReason('');
      setFocusId(result.principal.principalId);
      say(
        setAddFeedback,
        'success',
        'Administrador criado. Agora escolha os poderes dele no painel PODERES.',
      );
    } catch {
      say(setAddFeedback, 'error', 'Falha ao criar administrador.');
    } finally {
      setBusy(null);
    }
  };

  /* recepção */

  const openReception = () => {
    if (busy !== null) return;
    if (!selected || !staffReason.trim()) {
      say(setStaffFeedback, 'error', 'Informe o motivo da alteração da Recepção.');
      return;
    }
    setConfirm({ kind: 'reception', principal: selected, reason: staffReason.trim() });
  };

  const toggleReceptionStaff = async (selected: AdminTeamPrincipal, staffReason: string) => {
    setBusy('reception');
    setStaffFeedback(null);
    try {
      const result = await setAdminTeamReceptionStaff({
        principalId: selected.principalId,
        active: !selected.receptionStaff,
        reason: staffReason.trim(),
      });
      if (result.status !== 'ok') {
        say(setStaffFeedback, 'error', teamFailureText('reception', result));
        return;
      }
      setPrincipals((current) =>
        current.map((principal) =>
          principal.principalId === result.principal.principalId ? result.principal : principal,
        ),
      );
      setStaffReason('');
      say(
        setStaffFeedback,
        'success',
        result.principal.receptionStaff
          ? 'Administrador adicionado ao atendimento da Recepção.'
          : 'Administrador removido do atendimento da Recepção.',
      );
    } catch {
      say(setStaffFeedback, 'error', 'Falha ao atualizar o staff da Recepção.');
    } finally {
      setBusy(null);
    }
  };

  const send = async (draft: ConfirmDraft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;
    try {
      if (draft.kind === 'save') {
        await save(draft.principal, new Set(draft.capabilities), draft.reason);
      } else if (draft.kind === 'add') {
        await addAdmin(draft.playerId, draft.reception, draft.reason);
      } else {
        await toggleReceptionStaff(draft.principal, draft.reason);
      }
    } finally {
      sendLatch.current.leave();
    }
  };

  const confirmView = (draft: ConfirmDraft) => {
    if (draft.kind === 'save') {
      return {
        title: 'SALVAR PODERES?',
        lines: [
          { term: 'Quem', value: nameOf(draft.principal.displayName) },
          { term: 'Entram', value: draft.added },
          { term: 'Saem', value: draft.removed },
          { term: 'Fica com', value: powersText(draft.capabilities.length) },
        ],
        danger: false,
      };
    }
    if (draft.kind === 'add') {
      return {
        title: 'ADICIONAR À EQUIPE?',
        lines: [
          { term: 'Quem', value: draft.name },
          { term: 'Poderes', value: 'Nenhum por enquanto. Escolha depois.' },
          {
            term: 'Recepção',
            value: draft.reception ? 'Também atende a Recepção.' : 'Não atende a Recepção.',
          },
        ],
        danger: false,
      };
    }
    const leaving = draft.principal.receptionStaff;
    return {
      title: leaving ? 'TIRAR DA RECEPÇÃO?' : 'INCLUIR NA RECEPÇÃO?',
      lines: [
        { term: 'Quem', value: nameOf(draft.principal.displayName) },
        {
          term: 'Depois',
          value: leaving
            ? 'Deixa de receber fichas para revisão.'
            : 'Passa a receber as menções de fichas para revisão.',
        },
      ],
      danger: leaving,
    };
  };

  const dialog = confirm ? confirmView(confirm) : null;

  return (
    <div className="pd-team">
      <div className="pd-team-side">
        <TeamList
          principals={principals}
          selectedId={selectedId}
          locked={busy !== null}
          focusId={focusId}
          onSelect={selectPrincipal}
        />
        <TeamAddPanel
          query={addQuery}
          results={addResults}
          playerId={addPlayerId}
          reception={addReception}
          reason={addReason}
          busy={busy === 'add' ? 'saving' : searching ? 'searching' : null}
          feedback={addFeedback}
          onQuery={setAddQuery}
          onSearch={(event) => void searchPlayersForAdmin(event)}
          onPick={(playerId) => {
            if (busy === null) setAddPlayerId(playerId);
          }}
          onReception={(on) => {
            if (busy === null) setAddReception(on);
          }}
          onReason={(text) => {
            if (busy === null) setAddReason(text);
          }}
          onAdd={openAdd}
        />
      </div>
      <div className="pd-team-main">
        <TeamPowersPanel
          selected={selected}
          catalog={catalog}
          draft={draft}
          query={query}
          reason={reason}
          saving={busy === 'save'}
          feedback={saveFeedback}
          onQuery={setQuery}
          onToggle={(key, on) =>
            editDraft((next) => {
              if (on) next.add(key);
              else next.delete(key);
            })
          }
          onApplyFound={applyFound}
          onReason={(text) => {
            if (busy === null) setReason(text);
          }}
          onSave={openSave}
        />
        {selected ? (
          <TeamReceptionPanel
            selected={selected}
            reason={staffReason}
            saving={busy === 'reception'}
            feedback={staffFeedback}
            onReason={(text) => {
              if (busy === null) setStaffReason(text);
            }}
            onToggle={openReception}
          />
        ) : null}
      </div>

      {confirm && dialog ? (
        <DeskConfirm
          title={dialog.title}
          lines={dialog.lines}
          reason={confirm.reason}
          yes="SIM"
          danger={dialog.danger}
          onAnswer={(yes) => {
            const draft = confirm;
            setConfirm(null);
            if (yes) void send(draft);
          }}
        />
      ) : null}
    </div>
  );
}

export function AdminTeamPage() {
  const { state: admin, trainerName } = useDeskAccess();
  const [teamLoad, setTeamLoad] = useState<TeamLoad>('loading');
  const [principals, setPrincipals] = useState<AdminTeamPrincipal[]>([]);
  const [catalog, setCatalog] = useState<AdminTeamCapability[]>([]);
  const owner = admin.status === 'admin' && admin.admin.owner;

  useEffect(() => {
    if (admin.status !== 'admin' || !owner) return;
    let active = true;
    setTeamLoad('loading');
    void getAdminTeam()
      .then((result) => {
        if (!active) return;
        if (result.status !== 'ok') {
          setTeamLoad('forbidden');
          return;
        }
        setPrincipals(result.principals);
        setCatalog(result.capabilityCatalog);
        setTeamLoad('ready');
      })
      .catch(() => {
        if (active) setTeamLoad('error');
      });
    return () => {
      active = false;
    };
  }, [admin.status, owner]);

  // enquanto a equipe carrega, a mesma tela neutra do portão (um 403 da equipe vira o 404 sem a mesa piscar antes)
  const gateState = owner && teamLoad === 'loading' ? LOADING_GATE : admin;

  return (
    <DeskGate state={gateState} allowed={owner && teamLoad !== 'forbidden'} loadingLabel="ABRINDO…">
      {admin.status === 'admin' ? (
        <ProfessorDesk
          module="security"
          title="EQUIPE"
          access={admin.admin}
          trainerName={trainerName}
        >
          {teamLoad === 'error' ? (
            <p className="pd-phrase" data-tone="error">
              Não foi possível carregar a equipe. Atualize a página para tentar de novo.
            </p>
          ) : (
            <TeamDesk initialPrincipals={principals} catalog={catalog} />
          )}
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}
