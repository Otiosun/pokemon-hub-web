import { type RefObject, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type AdminRewardCatalogRelease,
  getAdminRewardCatalog,
} from '../../player-api/playerPortalAdminRewardCatalogClient';
import {
  DRAFT_ACTIONS,
  type DraftAction,
  kindLabel,
  prettyTemplate,
  RESOURCE_KINDS,
  type ResourceKind,
  releaseNumber,
} from '../../professor/content/contentView';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { deskDate, rejectionText, releaseStatusLabel } from '../../professor/deskLabels';
import { contentDraftProblem, reasonHint } from '../../professor/deskRules';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import { runAdminRepairOperation } from './adminRepairOperationWorkflow';
import '../../professor/admin.css';

type Feedback = { tone: 'success' | 'error' | 'attention'; text: string } | null;
type LifecycleOperation = 'content.release.validate' | 'content.release.publish';
type DraftOperation = 'content.draft.create' | 'content.draft.replace' | 'content.draft.deactivate';

const REASON_MAX = 2000;

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  return feedback ? (
    <p className="pd-feedback" data-tone={feedback.tone}>
      {feedback.text}
    </p>
  ) : null;
}

function releaseDate(release: AdminRewardCatalogRelease): string {
  return release.publishedAt
    ? `Publicada em ${deskDate(release.publishedAt)}`
    : `Criada em ${deskDate(release.createdAt)}`;
}

/* ── VERSÕES: a lista ────────────────────────────────────────────────────── */

export type ContentReleaseListProps = {
  releases: readonly AdminRewardCatalogRelease[];
  selectedId: string;
  /** durante um envio a escolha fica parada (a resposta volta para a versão escolhida) */
  locked: boolean;
  /** o cartão escolhido: é para ele que o foco volta se o botão da ação sumir */
  selectedRef: RefObject<HTMLButtonElement | null>;
  onSelect(release: AdminRewardCatalogRelease): void;
};

export function ContentReleaseList({
  releases,
  selectedId,
  locked,
  selectedRef,
  onSelect,
}: ContentReleaseListProps) {
  return (
    <DeskPanel
      title="VERSÕES"
      note={releases.length === 1 ? '1 versão' : `${releases.length} versões`}
    >
      {releases.length === 0 ? (
        <p className="pd-empty">Nenhuma versão de conteúdo.</p>
      ) : (
        <ul className="pd-team-people">
          {releases.map((release) => {
            const chosen = release.releaseId === selectedId;
            return (
              <li key={release.releaseId}>
                <button
                  ref={chosen ? selectedRef : undefined}
                  type="button"
                  className="pd-team-person"
                  aria-pressed={chosen}
                  aria-disabled={locked ? 'true' : undefined}
                  onClick={() => {
                    if (!locked) onSelect(release);
                  }}
                >
                  <strong className="pd-wrap">{release.name}</strong>
                  <span className="pd-team-person-line">
                    <span>{`${releaseNumber(release.releaseNo)} · ${releaseStatusLabel(release.status)}`}</span>
                    {release.active ? (
                      <span className="pd-seal">
                        <PlateText text="EM USO" />
                      </span>
                    ) : null}
                  </span>
                  <span className="pd-team-person-line">{releaseDate(release)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </DeskPanel>
  );
}

/* ── VERSÃO ESCOLHIDA: validar e publicar ────────────────────────────────── */

export type ContentReleasePanelProps = {
  selected: AdminRewardCatalogRelease;
  capabilities: readonly string[];
  reason: string;
  /** este painel está enviando (o nome do botão muda) */
  busy: boolean;
  /** algum envio da página está em curso: os campos e os botões ficam parados */
  locked: boolean;
  feedback: Feedback;
  /** o VALIDAR ou o PUBLICAR (nunca os dois juntos) */
  actionRef: RefObject<HTMLButtonElement | null>;
  onReason(reason: string): void;
  onRun(operationType: LifecycleOperation): void;
};

function noActionText(selected: AdminRewardCatalogRelease): string {
  if (selected.status === 'PUBLISHED') return 'Esta versão já foi publicada.';
  if (selected.status === 'DRAFT') return 'Sua conta não pode validar versões.';
  if (selected.status === 'VALIDATED') return 'Sua conta não pode publicar versões.';
  return 'Nada a fazer nesta versão.';
}

export function ContentReleasePanel({
  selected,
  capabilities,
  reason,
  busy,
  locked,
  feedback,
  actionRef,
  onReason,
  onRun,
}: ContentReleasePanelProps) {
  const ids = useId();
  const hintId = `${ids}-hint`;
  const canValidate = selected.status === 'DRAFT' && capabilities.includes('content.validate');
  const canPublish = selected.status === 'VALIDATED' && capabilities.includes('content.publish');
  return (
    <DeskPanel title="VERSÃO ESCOLHIDA">
      <p className="pd-team-who pd-wrap">
        <strong>{selected.name}</strong>
        {selected.active ? (
          <span className="pd-seal">
            <PlateText text="EM USO" />
          </span>
        ) : null}
      </p>
      <dl className="pd-facts">
        <div className="pd-fact">
          <dt>Número</dt>
          <dd>{releaseNumber(selected.releaseNo)}</dd>
        </div>
        <div className="pd-fact">
          <dt>Situação</dt>
          <dd>{releaseStatusLabel(selected.status)}</dd>
        </div>
        <div className="pd-fact">
          <dt>No jogo</dt>
          <dd>{selected.active ? 'Em uso agora' : 'Fora do jogo'}</dd>
        </div>
        <div className="pd-fact">
          <dt>Criada</dt>
          <dd>{deskDate(selected.createdAt)}</dd>
        </div>
        {selected.publishedAt ? (
          <div className="pd-fact">
            <dt>Publicada</dt>
            <dd>{deskDate(selected.publishedAt)}</dd>
          </div>
        ) : null}
      </dl>

      {canValidate || canPublish ? (
        <div className="pd-content-run">
          <label className="pd-field">
            <span className="pd-field-label">
              <PlateText text="MOTIVO" />
            </span>
            <textarea
              className="pd-input pd-textarea"
              value={reason}
              maxLength={REASON_MAX}
              rows={3}
              placeholder="Ex.: versão de inverno revisada pela equipe."
              aria-describedby={hintId}
              readOnly={locked}
              onChange={(event) => onReason(event.target.value)}
            />
            <span className="pd-hint" id={hintId}>
              {reasonHint(reason, 1, REASON_MAX)}
            </span>
          </label>
          <div className="pd-adjust-actions">
            {canValidate ? (
              <button
                ref={actionRef}
                type="button"
                className="pd-btn pd-btn-go"
                aria-disabled={locked ? 'true' : undefined}
                onClick={() => onRun('content.release.validate')}
              >
                <PlateText text={busy ? 'VALIDANDO…' : 'VALIDAR'} />
              </button>
            ) : null}
            {canPublish ? (
              <button
                ref={actionRef}
                type="button"
                className="pd-btn pd-btn-danger"
                aria-disabled={locked ? 'true' : undefined}
                onClick={() => onRun('content.release.publish')}
              >
                <PlateText text={busy ? 'PUBLICANDO…' : 'PUBLICAR'} />
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="pd-empty pd-content-none">{noActionText(selected)}</p>
      )}
      <FeedbackLine feedback={feedback} />
    </DeskPanel>
  );
}

/* ── MODO AVANÇADO: editar o rascunho (JSON e ID de recurso: exceção DA §4) ── */

export type ContentAdvancedProps = {
  selected: AdminRewardCatalogRelease;
  action: DraftAction;
  kind: ResourceKind;
  resourceId: string;
  json: string;
  reason: string;
  /** o modo avançado está enviando (o nome do botão muda) */
  busy: boolean;
  /** algum envio da página está em curso: o formulário fica parado */
  locked: boolean;
  /** `content.draft.edit`: só mostra ou esconde o formulário (o servidor continua sendo quem decide) */
  canEdit: boolean;
  feedback: Feedback;
  onAction(action: DraftAction): void;
  onKind(kind: ResourceKind): void;
  onResourceId(id: string): void;
  onJson(json: string): void;
  onReason(reason: string): void;
  onApply(): void;
};

export function ContentAdvanced({
  selected,
  action,
  kind,
  resourceId,
  json,
  reason,
  busy,
  locked,
  canEdit,
  feedback,
  onAction,
  onKind,
  onResourceId,
  onJson,
  onReason,
  onApply,
}: ContentAdvancedProps) {
  const ids = useId();
  const hintId = `${ids}-hint`;
  return (
    <details className="pd-advanced">
      <summary className="pd-advanced-summary">
        <span className="pd-advanced-plate">
          <PlateText text="MODO AVANÇADO" />
        </span>
        <span className="pd-hint">Editar o rascunho campo a campo, com os campos técnicos.</span>
      </summary>
      <div className="pd-advanced-body">
        {!canEdit ? (
          <p className="pd-empty">Sua conta não pode editar o rascunho.</p>
        ) : selected.status !== 'DRAFT' ? (
          <p className="pd-empty">Só versões em rascunho podem ser editadas.</p>
        ) : (
          <>
            <fieldset
              className="pd-batch-set"
              aria-disabled={locked ? 'true' : undefined}
              inert={locked || undefined}
            >
              <legend className="pd-sr">Alteração no rascunho de {selected.name}</legend>
              <fieldset className="pd-choice">
                <legend className="pd-field-label">
                  <PlateText text="AÇÃO" />
                </legend>
                <div className="pd-choice-row">
                  {DRAFT_ACTIONS.map((entry) => (
                    <label key={entry.value} className="pd-choice-option">
                      <input
                        type="radio"
                        name={`${ids}-action`}
                        checked={action === entry.value}
                        onChange={() => onAction(entry.value)}
                      />
                      <span className="pd-choice-plate">
                        <PlateText text={entry.plate} />
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="pd-batch-fields">
                <label className="pd-field">
                  <span className="pd-field-label">
                    <PlateText text="TIPO" />
                  </span>
                  <select
                    className="pd-input"
                    value={kind}
                    onChange={(event) => onKind(event.target.value as ResourceKind)}
                  >
                    {RESOURCE_KINDS.map((entry) => (
                      <option key={entry.value} value={entry.value}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                </label>

                {action !== 'CREATE' ? (
                  <label className="pd-field pd-batch-wide">
                    <span className="pd-field-label">
                      <PlateText text="ID DO RECURSO" />
                    </span>
                    <input
                      className="pd-input pd-content-id"
                      value={resourceId}
                      spellCheck={false}
                      autoComplete="off"
                      readOnly={locked}
                      onChange={(event) => onResourceId(event.target.value.trim())}
                    />
                  </label>
                ) : null}
              </div>

              {action !== 'DEACTIVATE' ? (
                <label className="pd-field">
                  <span className="pd-field-label">
                    <PlateText text="CAMPOS DO RECURSO" />
                  </span>
                  <textarea
                    className="pd-input pd-textarea pd-json"
                    value={json}
                    rows={14}
                    spellCheck={false}
                    readOnly={locked}
                    onChange={(event) => onJson(event.target.value)}
                  />
                </label>
              ) : null}

              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="MOTIVO" />
                </span>
                <textarea
                  className="pd-input pd-textarea"
                  value={reason}
                  maxLength={REASON_MAX}
                  rows={3}
                  placeholder="Por que este conteúdo está sendo alterado?"
                  aria-describedby={hintId}
                  readOnly={locked}
                  onChange={(event) => onReason(event.target.value)}
                />
                <span className="pd-hint" id={hintId}>
                  {reasonHint(reason, 1, REASON_MAX)}
                </span>
              </label>
            </fieldset>
            <div className="pd-adjust-actions pd-batch-actions">
              <button
                type="button"
                className={action === 'DEACTIVATE' ? 'pd-btn pd-btn-danger' : 'pd-btn pd-btn-go'}
                aria-disabled={locked ? 'true' : undefined}
                onClick={onApply}
              >
                <PlateText text={busy ? 'APLICANDO…' : 'APLICAR NO RASCUNHO'} />
              </button>
            </div>
          </>
        )}
        <FeedbackLine feedback={feedback} />
      </div>
    </details>
  );
}

/* ── a página ────────────────────────────────────────────────────────────── */

type ConfirmDraft =
  | {
      kind: 'lifecycle';
      release: AdminRewardCatalogRelease;
      operationType: LifecycleOperation;
      reason: string;
    }
  | {
      kind: 'draft';
      release: AdminRewardCatalogRelease;
      operationType: DraftOperation;
      input: Record<string, unknown>;
      action: DraftAction;
      resourceKind: ResourceKind;
      reason: string;
    };

type Busy = 'lifecycle' | 'draft' | null;

/** O estado e os pedidos da página; mora dentro da mesa para anunciar na região única dela. */
function ContentDesk({ capabilities }: { capabilities: readonly string[] }) {
  const announce = useDeskAnnounce();
  const [releases, setReleases] = useState<AdminRewardCatalogRelease[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reason, setReason] = useState('');
  const [lifecycleFeedback, setLifecycleFeedback] = useState<Feedback>(null);

  const [draftAction, setDraftAction] = useState<DraftAction>('CREATE');
  const [resourceKind, setResourceKind] = useState<ResourceKind>('SPECIES');
  const [resourceId, setResourceId] = useState('');
  const [resourceJson, setResourceJson] = useState(prettyTemplate('CREATE', 'SPECIES'));
  const [draftReason, setDraftReason] = useState('');
  const [draftFeedback, setDraftFeedback] = useState<Feedback>(null);

  const [busy, setBusy] = useState<Busy>(null);
  const [confirm, setConfirm] = useState<ConfirmDraft | null>(null);
  const [refocus, setRefocus] = useState(0);
  const sendLatch = useRef<ActionLatch | null>(null);
  const actionRef = useRef<HTMLButtonElement | null>(null);
  const selectedRef = useRef<HTMLButtonElement | null>(null);

  const selected = useMemo(
    () => releases.find((release) => release.releaseId === selectedId) ?? releases[0],
    [releases, selectedId],
  );

  const reload = useCallback(async () => {
    try {
      const result = await getAdminRewardCatalog();
      if (result.status !== 'ok') {
        setLoadState('error');
        return;
      }
      setReleases(result.releases);
      setSelectedId((current) =>
        result.releases.some((entry) => entry.releaseId === current)
          ? current
          : (result.releases[0]?.releaseId ?? ''),
      );
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // depois de um sucesso o VALIDAR pode sumir (a versão virou Validado): o foco vai para o PUBLICAR que entrou no
  // lugar, ou para o cartão da versão; nunca cai no <body>
  useEffect(() => {
    if (refocus === 0) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    (actionRef.current ?? selectedRef.current)?.focus();
  }, [refocus]);

  const say = (
    set: (feedback: Feedback) => void,
    tone: NonNullable<Feedback>['tone'],
    text: string,
  ) => {
    set({ tone, text });
    announce(text);
  };

  const selectRelease = (release: AdminRewardCatalogRelease) => {
    if (busy !== null) return;
    setSelectedId(release.releaseId);
    // um motivo escrito para uma versão não passa para outra
    setReason('');
    setDraftReason('');
    setConfirm(null);
    setLifecycleFeedback(null);
    setDraftFeedback(null);
  };

  const openLifecycle = (operationType: LifecycleOperation) => {
    if (busy !== null) return;
    if (!selected) return;
    if (!reason.trim()) {
      say(setLifecycleFeedback, 'error', 'Informe o motivo da operação.');
      return;
    }
    setConfirm({ kind: 'lifecycle', release: selected, operationType, reason: reason.trim() });
  };

  const runLifecycle = async (
    selected: AdminRewardCatalogRelease,
    operationType: LifecycleOperation,
    reason: string,
  ) => {
    setBusy('lifecycle');
    setLifecycleFeedback(null);
    try {
      const result = await runAdminRepairOperation({
        requestId: crypto.randomUUID(),
        operationType,
        input: { releaseId: selected.releaseId },
        reason: reason.trim(),
        expectedRevision: selected.revision,
      });
      if (result.status === 'applied') {
        say(
          setLifecycleFeedback,
          'success',
          operationType.endsWith('.validate') ? 'Versão validada.' : 'Versão publicada.',
        );
        setReason('');
        await reload();
        setRefocus((n) => n + 1);
      } else if (result.status === 'awaiting-approval') {
        say(
          setLifecycleFeedback,
          'attention',
          'A publicação está aguardando aprovação de outro administrador.',
        );
      } else if (result.status === 'denied') {
        say(setLifecycleFeedback, 'error', 'Sua sessão não possui autorização para esta operação.');
      } else {
        say(setLifecycleFeedback, 'error', rejectionText(result.code));
      }
    } catch {
      say(setLifecycleFeedback, 'error', 'Falha de rede ao operar a versão.');
    } finally {
      setBusy(null);
    }
  };

  const switchDraftAction = (action: DraftAction) => {
    if (busy !== null) return;
    setDraftAction(action);
    setDraftFeedback(null);
    if (action !== 'DEACTIVATE') setResourceJson(prettyTemplate(action, resourceKind));
  };
  const switchKind = (kind: ResourceKind) => {
    if (busy !== null) return;
    setResourceKind(kind);
    setDraftFeedback(null);
    if (draftAction !== 'DEACTIVATE') setResourceJson(prettyTemplate(draftAction, kind));
  };

  const openDraft = () => {
    if (busy !== null) return;
    if (!selected) return;
    const problem = contentDraftProblem({
      releaseStatus: selected.status,
      action: draftAction,
      resourceId,
      json: resourceJson,
      reason: draftReason,
    });
    if (!problem.ok) {
      say(setDraftFeedback, 'error', problem.message);
      return;
    }
    const body = problem.body;
    const operationType: DraftOperation =
      draftAction === 'CREATE'
        ? 'content.draft.create'
        : draftAction === 'REPLACE'
          ? 'content.draft.replace'
          : 'content.draft.deactivate';
    const input =
      draftAction === 'CREATE'
        ? { releaseId: selected.releaseId, resource: { kind: resourceKind, ...body } }
        : draftAction === 'REPLACE'
          ? {
              releaseId: selected.releaseId,
              resourceId: resourceId.trim(),
              resource: { kind: resourceKind, ...body },
            }
          : { releaseId: selected.releaseId, resourceKind, resourceId: resourceId.trim() };
    setConfirm({
      kind: 'draft',
      release: selected,
      operationType,
      input,
      action: draftAction,
      resourceKind,
      reason: draftReason.trim(),
    });
  };

  const runDraft = async (
    selected: AdminRewardCatalogRelease,
    operationType: DraftOperation,
    input: Record<string, unknown>,
    draftReason: string,
  ) => {
    setBusy('draft');
    setDraftFeedback(null);
    try {
      const result = await runAdminRepairOperation({
        requestId: crypto.randomUUID(),
        operationType,
        input,
        reason: draftReason.trim(),
        expectedRevision: selected.revision,
      });
      if (result.status === 'applied') {
        say(setDraftFeedback, 'success', 'Alteração de conteúdo aplicada e auditada.');
        setDraftReason('');
        await reload();
      } else if (result.status === 'awaiting-approval') {
        say(setDraftFeedback, 'attention', 'A alteração aguarda aprovação.');
      } else if (result.status === 'denied') {
        say(setDraftFeedback, 'error', 'Sua sessão não possui autorização para editar conteúdo.');
      } else {
        say(setDraftFeedback, 'error', rejectionText(result.code));
      }
    } catch {
      say(setDraftFeedback, 'error', 'Falha de rede ao editar conteúdo.');
    } finally {
      setBusy(null);
    }
  };

  const send = async (draft: ConfirmDraft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;
    try {
      if (draft.kind === 'lifecycle') {
        await runLifecycle(draft.release, draft.operationType, draft.reason);
      } else {
        await runDraft(draft.release, draft.operationType, draft.input, draft.reason);
      }
    } finally {
      sendLatch.current.leave();
    }
  };

  const confirmView = (draft: ConfirmDraft) => {
    if (draft.kind === 'lifecycle') {
      const publish = draft.operationType === 'content.release.publish';
      return {
        title: publish ? 'PUBLICAR VERSÃO?' : 'VALIDAR VERSÃO?',
        lines: [
          {
            term: 'Versão',
            value: `${draft.release.name} (${releaseNumber(draft.release.releaseNo)})`,
          },
          { term: 'Agora', value: releaseStatusLabel(draft.release.status) },
          {
            term: 'Depois',
            value: publish
              ? 'Publicada: passa a valer no jogo. Não dá para desfazer por aqui.'
              : 'Validada: fica pronta para publicar.',
          },
        ],
        danger: publish,
      };
    }
    const action = DRAFT_ACTIONS.find((entry) => entry.value === draft.action);
    return {
      title: 'APLICAR NO RASCUNHO?',
      lines: [
        {
          term: 'Versão',
          value: `${draft.release.name} (${releaseNumber(draft.release.releaseNo)})`,
        },
        { term: 'Ação', value: action?.word ?? 'Alterar o rascunho' },
        { term: 'Tipo', value: kindLabel(draft.resourceKind) },
        ...(draft.action === 'CREATE'
          ? []
          : [{ term: 'Recurso', value: 'o recurso indicado no modo avançado' }]),
      ],
      danger: draft.action === 'DEACTIVATE',
    };
  };

  if (loadState === 'loading') {
    return <p className="pd-phrase">Carregando as versões de conteúdo…</p>;
  }
  if (loadState === 'error') {
    return (
      <p className="pd-phrase" data-tone="error">
        Não foi possível carregar as versões. Atualize a página para tentar de novo.
      </p>
    );
  }

  const dialog = confirm ? confirmView(confirm) : null;

  return (
    <div className="pd-content">
      <div className="pd-content-side">
        <ContentReleaseList
          releases={releases}
          selectedId={selected?.releaseId ?? ''}
          locked={busy !== null}
          selectedRef={selectedRef}
          onSelect={selectRelease}
        />
      </div>
      {selected ? (
        <div className="pd-content-main">
          <ContentReleasePanel
            selected={selected}
            capabilities={capabilities}
            reason={reason}
            busy={busy === 'lifecycle'}
            locked={busy !== null}
            feedback={lifecycleFeedback}
            actionRef={actionRef}
            onReason={(text) => {
              if (busy === null) setReason(text);
            }}
            onRun={openLifecycle}
          />
          <ContentAdvanced
            selected={selected}
            action={draftAction}
            kind={resourceKind}
            resourceId={resourceId}
            json={resourceJson}
            reason={draftReason}
            busy={busy === 'draft'}
            locked={busy !== null}
            canEdit={capabilities.includes('content.draft.edit')}
            feedback={draftFeedback}
            onAction={switchDraftAction}
            onKind={switchKind}
            onResourceId={(id) => {
              if (busy === null) setResourceId(id);
            }}
            onJson={(text) => {
              if (busy === null) setResourceJson(text);
            }}
            onReason={(text) => {
              if (busy === null) setDraftReason(text);
            }}
            onApply={openDraft}
          />
        </div>
      ) : null}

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

export function AdminContentPage() {
  const { state: admin, trainerName } = useDeskAccess();
  const capabilities = admin.status === 'admin' ? admin.admin.capabilities : [];
  const canSee =
    capabilities.includes('content.draft.edit') ||
    capabilities.includes('content.validate') ||
    capabilities.includes('content.publish');

  return (
    <DeskGate state={admin} allowed={canSee} loadingLabel="ABRINDO…">
      {admin.status === 'admin' ? (
        <ProfessorDesk
          module="content"
          title="CONTEÚDO"
          access={admin.admin}
          trainerName={trainerName}
        >
          <p className="pd-lead">
            Revise a versão antes de validar ou publicar. A edição campo a campo fica no modo
            avançado, embaixo.
          </p>
          <ContentDesk capabilities={capabilities} />
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}
