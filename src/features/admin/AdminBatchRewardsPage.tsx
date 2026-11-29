import { type FormEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type AdminPlayerSearchItem,
  type AdminPlayerStatus,
  searchAdminPlayers,
} from '../../player-api/playerPortalAdminPlayersClient';
import {
  type AdminRewardCatalogCurrency,
  type AdminRewardCatalogItem,
  type AdminRewardCatalogSpecies,
  getAdminRewardCatalog,
} from '../../player-api/playerPortalAdminRewardCatalogClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { dexNumber } from '../../professor/deskLabels';
import { nextRequestId, reasonHint } from '../../professor/deskRules';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import {
  adminBatchErrorMessage,
  batchProblemText,
  batchResultText,
  canUseBatch,
  chunksLine,
  playersCount,
  type RewardDirection,
  type RewardKind,
  rewardKindsFor,
  rewardLine,
  sampleNames,
} from '../../professor/rewards/rewardsView';
import {
  type AdminBatchRewardPreview,
  buildBatchRewardExecuteRequest,
  buildBatchRewardPreviewRequest,
  runBatchRewardExecution,
  runBatchRewardPreview,
} from './adminBatchRewardWorkflow';
import '../../professor/admin.css';

type TargetMode = 'SELECTED' | 'STATUS';
type SearchState = 'idle' | 'loading' | 'error';

const STATUS_OPTIONS: Array<{ value: AdminPlayerStatus; label: string }> = [
  { value: 'ACTIVE', label: 'Ativos' },
  { value: 'SUSPENDED', label: 'Suspensos' },
  { value: 'ARCHIVED', label: 'Arquivados' },
];

const REASON_MAX = 2000;
/** Quantos jogadores a lista mostra de cada vez (etapa 8, D15: 50 nomes deixavam o painel 2 a ~4000px no celular). */
const BATCH_PAGE_SIZE = 12;
const NO_CAPABILITIES: readonly string[] = [];
const SEARCH_ERROR = 'Não foi possível consultar os jogadores. Nada foi alterado.';
const NETWORK_TEXT = 'Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.';

/** O formulário inteiro: toda mudança de campo passa por `edit`, que invalida a revisão (como hoje). */
export type BatchForm = {
  targetMode: TargetMode;
  filterStatus: AdminPlayerStatus;
  selectedIds: string[];
  rewardKind: RewardKind;
  amount: string;
  direction: RewardDirection;
  currencyId: string;
  itemId: string;
  speciesId: string;
  shinySeen: boolean;
  reason: string;
};

export const INITIAL_BATCH_FORM: BatchForm = {
  targetMode: 'SELECTED',
  filterStatus: 'ACTIVE',
  selectedIds: [],
  rewardKind: 'PROGRESSION',
  amount: '',
  direction: 'ADD',
  currencyId: '',
  itemId: '',
  speciesId: '',
  shinySeen: false,
  reason: '',
};

type BatchCatalog = {
  state: 'idle' | 'loading' | 'error';
  items: AdminRewardCatalogItem[];
  currencies: AdminRewardCatalogCurrency[];
  species: AdminRewardCatalogSpecies[];
};

function selectedText(n: number): string {
  if (n === 0) return 'Nenhum jogador marcado.';
  return n === 1 ? '1 selecionado' : `${n} selecionados`;
}

function statusPlural(status: AdminPlayerStatus): string {
  return STATUS_OPTIONS.find((option) => option.value === status)?.label ?? 'Outra situação';
}

/* ── 1 · QUEM RECEBE ─────────────────────────────────────────────────────── */

export type BatchTargetPanelProps = {
  form: BatchForm;
  query: string;
  players: AdminPlayerSearchItem[];
  searchState: SearchState;
  locked: boolean;
  onEdit(patch: Partial<BatchForm>): void;
  onQuery(query: string): void;
  onSearch(event: FormEvent<HTMLFormElement>): void;
};

export function BatchTargetPanel({
  form,
  query,
  players,
  searchState,
  locked,
  onEdit,
  onQuery,
  onSearch,
}: BatchTargetPanelProps) {
  const ids = useId();
  const selected = new Set(form.selectedIds);
  // Só exibição: a busca, as caixas e a seleção não mudam. Uma lista nova (outra busca) volta aos 12 primeiros.
  const [page, setPage] = useState({ players, shown: BATCH_PAGE_SIZE });
  const shown = page.players === players ? page.shown : BATCH_PAGE_SIZE;
  const visiblePlayers = players.slice(0, shown);
  const listRef = useRef<HTMLUListElement>(null);
  // o foco vai para a caixa do primeiro jogador novo (o botão some na última leva; o foco nunca cai no <body>)
  const focusFrom = useRef<number | null>(null);
  useEffect(() => {
    if (focusFrom.current === null) return;
    const boxes = listRef.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    boxes?.[focusFrom.current]?.focus();
    focusFrom.current = null;
  });
  const showMore = () => {
    focusFrom.current = shown;
    setPage({ players, shown: shown + BATCH_PAGE_SIZE });
  };
  const toggle = (playerId: string) =>
    onEdit({
      selectedIds: selected.has(playerId)
        ? form.selectedIds.filter((id) => id !== playerId)
        : [...form.selectedIds, playerId],
    });

  return (
    <DeskPanel
      title="1 · QUEM RECEBE"
      note={
        form.targetMode === 'SELECTED'
          ? selectedText(form.selectedIds.length)
          : `Todos os jogadores ${statusPlural(form.filterStatus).toLocaleLowerCase('pt-BR')}.`
      }
    >
      <fieldset
        className="pd-batch-set"
        aria-disabled={locked ? 'true' : undefined}
        inert={locked || undefined}
      >
        <legend className="pd-sr">Quem recebe</legend>
        <div className="pd-choice-row" role="radiogroup" aria-label="Como escolher">
          {(
            [
              ['SELECTED', 'SELECIONADOS'],
              ['STATUS', 'POR SITUAÇÃO'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="pd-choice-option">
              <input
                type="radio"
                name={`${ids}-mode`}
                checked={form.targetMode === value}
                onChange={() => onEdit({ targetMode: value })}
              />
              <span className="pd-choice-plate">
                <PlateText text={label} />
              </span>
            </label>
          ))}
        </div>

        {form.targetMode === 'SELECTED' ? (
          <>
            <form className="pd-batch-search" onSubmit={onSearch}>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="BUSCAR TREINADOR" />
                </span>
                <input
                  className="pd-input"
                  type="search"
                  value={query}
                  onChange={(event) => onQuery(event.target.value)}
                  placeholder="Nome do treinador"
                  maxLength={80}
                />
              </label>
              <button
                className="pd-btn pd-btn-go"
                type="submit"
                aria-disabled={searchState === 'loading' ? 'true' : undefined}
              >
                <PlateText text={searchState === 'loading' ? 'BUSCANDO…' : 'BUSCAR'} />
              </button>
            </form>
            {searchState === 'error' ? (
              <p className="pd-feedback" data-tone="error">
                {SEARCH_ERROR}
              </p>
            ) : players.length === 0 ? (
              <p className="pd-empty">
                {searchState === 'loading'
                  ? 'Buscando jogadores…'
                  : 'Nenhum jogador ativo encontrado.'}
              </p>
            ) : (
              <ul className="pd-batch-players" aria-label="Jogadores ativos" ref={listRef}>
                {visiblePlayers.map((player) => (
                  <li key={player.playerId}>
                    <label className="pd-batch-player">
                      <input
                        type="checkbox"
                        checked={selected.has(player.playerId)}
                        onChange={() => toggle(player.playerId)}
                      />
                      <span className="pd-batch-player-text">
                        <strong>{player.trainerName?.trim() || 'Treinador sem nome'}</strong>
                        <span className="pd-batch-player-note">
                          Nv. {player.trainerLevel} ·{' '}
                          {BigInt(
                            /^-?\d+$/.test(player.insigniaPoints) ? player.insigniaPoints : '0',
                          ).toLocaleString('pt-BR')}{' '}
                          pontos
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {searchState !== 'error' && players.length > shown ? (
              <div className="pd-batch-more">
                <button className="pd-btn" type="button" onClick={showMore}>
                  <PlateText text="MOSTRAR MAIS 12" />
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <label className="pd-field">
            <span className="pd-field-label">
              <PlateText text="SITUAÇÃO" />
            </span>
            <select
              className="pd-input"
              value={form.filterStatus}
              onChange={(event) =>
                onEdit({ filterStatus: event.target.value as AdminPlayerStatus })
              }
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className="pd-hint">
              A revisão conta todos os jogadores nesta situação antes do envio.
            </span>
          </label>
        )}
      </fieldset>
    </DeskPanel>
  );
}

/* ── 2 · RECOMPENSA ──────────────────────────────────────────────────────── */

export type BatchRewardPanelProps = {
  form: BatchForm;
  kinds: readonly { value: RewardKind; label: string }[];
  catalog: BatchCatalog;
  locked: boolean;
  onEdit(patch: Partial<BatchForm>): void;
};

export function BatchRewardPanel({ form, kinds, catalog, locked, onEdit }: BatchRewardPanelProps) {
  const ids = useId();
  const hintId = `${ids}-hint`;
  const amountHintId = `${ids}-amount`;
  const loading = catalog.state === 'loading';
  const kind = form.rewardKind;

  return (
    <DeskPanel title="2 · RECOMPENSA" note="Motivo obrigatório. Tudo fica registrado na auditoria.">
      <fieldset
        className="pd-batch-set"
        aria-disabled={locked ? 'true' : undefined}
        inert={locked || undefined}
      >
        <legend className="pd-sr">Recompensa</legend>
        <fieldset className="pd-choice">
          <legend className="pd-field-label">
            <PlateText text="TIPO" />
          </legend>
          <div className="pd-choice-row">
            {kinds.map((option) => (
              <label key={option.value} className="pd-choice-option">
                <input
                  type="radio"
                  name={`${ids}-kind`}
                  checked={kind === option.value}
                  onChange={() => onEdit({ rewardKind: option.value })}
                />
                <span className="pd-choice-plate">
                  <PlateText text={option.label} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="pd-batch-fields">
          {kind === 'WALLET' ? (
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="MOEDA" />
              </span>
              <select
                className="pd-input"
                value={form.currencyId}
                aria-disabled={loading ? 'true' : undefined}
                onChange={(event) => onEdit({ currencyId: event.target.value })}
              >
                {catalog.currencies.map((currency) => (
                  <option key={currency.currencyId} value={currency.currencyId}>
                    {currency.displayName}
                  </option>
                ))}
              </select>
            </label>
          ) : kind === 'ITEM' ? (
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="ITEM" />
              </span>
              <select
                className="pd-input"
                value={form.itemId}
                aria-disabled={loading ? 'true' : undefined}
                onChange={(event) => onEdit({ itemId: event.target.value })}
              >
                {catalog.items.map((item) => (
                  <option key={item.itemId} value={item.itemId}>
                    {item.displayName}
                  </option>
                ))}
              </select>
            </label>
          ) : kind === 'POKEDEX_SEEN' ? (
            <>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="ESPÉCIE" />
                </span>
                <select
                  className="pd-input"
                  value={form.speciesId}
                  aria-disabled={loading ? 'true' : undefined}
                  onChange={(event) => onEdit({ speciesId: event.target.value })}
                >
                  {catalog.species.map((species) => (
                    <option key={species.speciesId} value={species.speciesId}>
                      {dexNumber(species.nationalDex)} · {species.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="REGISTRO" />
                </span>
                <select
                  className="pd-input"
                  value={form.shinySeen ? 'SHINY' : 'NORMAL'}
                  onChange={(event) => onEdit({ shinySeen: event.target.value === 'SHINY' })}
                >
                  <option value="NORMAL">Visto</option>
                  <option value="SHINY">Visto como shiny</option>
                </select>
              </label>
            </>
          ) : null}

          {kind !== 'POKEDEX_SEEN' ? (
            <>
              <fieldset className="pd-choice">
                <legend className="pd-field-label">
                  <PlateText text="O QUE FAZER" />
                </legend>
                <div className="pd-choice-row">
                  {(
                    [
                      ['ADD', 'DAR'],
                      ['REMOVE', 'TIRAR'],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value} className="pd-choice-option" data-tone={value}>
                      <input
                        type="radio"
                        name={`${ids}-direction`}
                        checked={form.direction === value}
                        onChange={() => onEdit({ direction: value })}
                      />
                      <span className="pd-choice-plate">
                        <PlateText text={label} />
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text={kind === 'PROGRESSION' ? 'PONTOS' : 'QUANTIDADE'} />
                </span>
                <input
                  className="pd-input pd-num"
                  value={form.amount}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  placeholder={kind === 'PROGRESSION' ? '50' : '1'}
                  aria-describedby={amountHintId}
                  onChange={(event) => onEdit({ amount: event.target.value.replace(/\D/g, '') })}
                />
                <span className="pd-hint" id={amountHintId}>
                  {form.amount
                    ? form.direction === 'ADD'
                      ? `Cada jogador recebe +${form.amount}.`
                      : `Cada jogador perde −${form.amount}.`
                    : 'Só o número. DAR soma e TIRAR subtrai.'}
                </span>
              </label>
            </>
          ) : null}

          <label className="pd-field pd-batch-wide">
            <span className="pd-field-label">
              <PlateText text="MOTIVO" />
            </span>
            <textarea
              className="pd-input pd-textarea"
              value={form.reason}
              maxLength={REASON_MAX}
              rows={4}
              placeholder="Ex.: recompensa do evento semanal"
              aria-describedby={hintId}
              onChange={(event) => onEdit({ reason: event.target.value })}
            />
            <span className="pd-hint" id={hintId}>
              {reasonHint(form.reason, 1, REASON_MAX)}
            </span>
          </label>
        </div>

        {catalog.state === 'error' && kind !== 'PROGRESSION' ? (
          <p className="pd-feedback" data-tone="error">
            Não foi possível carregar o catálogo de recompensas.
          </p>
        ) : null}
      </fieldset>
    </DeskPanel>
  );
}

/* ── 3 · REVISAR E ENVIAR ────────────────────────────────────────────────── */

export type BatchReview = {
  players: string;
  reward: string;
  chunks: string;
  sample: { names: string[]; others: number };
  danger: boolean;
};

export type BatchReviewPanelProps = {
  review: BatchReview | null;
  busy: 'previewing' | 'executing' | null;
  sent: boolean;
  /** false só quando falta escolher a moeda, o item ou a espécie (o catálogo ainda não chegou). */
  canPrepare: boolean;
  feedback: { tone: 'success' | 'error'; text: string } | null;
  onPrepare(): void;
  onConfirm(): void;
};

export function BatchReviewPanel({
  review,
  busy,
  sent,
  canPrepare,
  feedback,
  onPrepare,
  onConfirm,
}: BatchReviewPanelProps) {
  const others = review?.sample.others ?? 0;
  const hasReview = review !== null;
  // a revisão troca o PREPARAR pelo CONFIRMAR: o foco vai junto (o anúncio da revisão sai uma vez, pela página)
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (hasReview) confirmRef.current?.focus();
  }, [hasReview]);
  return (
    <DeskPanel
      title="3 · REVISAR E ENVIAR"
      tone={review?.danger ? 'danger' : 'normal'}
      note="Nada muda antes do envio. Qualquer mudança acima pede uma revisão nova."
    >
      {review ? (
        <>
          <dl className="pd-facts">
            <div className="pd-fact">
              <dt>Quem recebe</dt>
              <dd>{review.players}</dd>
            </div>
            <div className="pd-fact">
              <dt>Recompensa</dt>
              <dd className="pd-wrap">{review.reward}</dd>
            </div>
            <div className="pd-fact">
              <dt>Envio</dt>
              <dd>{review.chunks}</dd>
            </div>
            {review.sample.names.length > 0 || others > 0 ? (
              <div className="pd-fact">
                <dt>Alguns nomes</dt>
                <dd>
                  <ul className="pd-batch-sample">
                    {review.sample.names.map((name, index) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: dois treinadores podem ter o mesmo nome
                      <li key={`${index}-${name}`} className="pd-wrap">
                        {name}
                      </li>
                    ))}
                    {others > 0 ? (
                      <li>
                        {review.sample.names.length > 0
                          ? `e mais ${playersCount(others)}`
                          : playersCount(others)}
                      </li>
                    ) : null}
                  </ul>
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="pd-adjust-actions pd-batch-actions">
            <button
              ref={confirmRef}
              type="button"
              className={review.danger ? 'pd-btn pd-btn-danger' : 'pd-btn pd-btn-go'}
              aria-disabled={busy !== null || sent ? 'true' : undefined}
              onClick={onConfirm}
            >
              <PlateText
                text={busy === 'executing' ? 'ENVIANDO…' : sent ? 'ENVIADO' : 'CONFIRMAR E ENVIAR'}
              />
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="pd-empty">
            Prepare a revisão para ver quantos jogadores recebem antes de enviar.
          </p>
          <div className="pd-adjust-actions pd-batch-actions">
            <button
              type="button"
              className="pd-btn pd-btn-go"
              aria-disabled={busy !== null || !canPrepare ? 'true' : undefined}
              onClick={onPrepare}
            >
              <PlateText text={busy === 'previewing' ? 'PREPARANDO…' : 'PREPARAR REVISÃO'} />
            </button>
          </div>
        </>
      )}

      {feedback ? (
        <p className="pd-feedback" data-tone={feedback.tone}>
          {feedback.text}
        </p>
      ) : null}
    </DeskPanel>
  );
}

/* ── a página ────────────────────────────────────────────────────────────── */

type ConfirmDraft = {
  preview: AdminBatchRewardPreview;
  reason: string;
  players: string;
  reward: string;
  chunks: string;
  danger: boolean;
};

/** O estado e os pedidos da página; mora dentro da mesa para anunciar na região única dela. */
function BatchRewardsDesk({ capabilities }: { capabilities: readonly string[] }) {
  const announce = useDeskAnnounce();
  const [form, setForm] = useState<BatchForm>(INITIAL_BATCH_FORM);
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<AdminPlayerSearchItem[]>([]);
  const [searchState, setSearchState] = useState<SearchState>('idle');
  const [catalogItems, setCatalogItems] = useState<AdminRewardCatalogItem[]>([]);
  const [catalogCurrencies, setCatalogCurrencies] = useState<AdminRewardCatalogCurrency[]>([]);
  const [catalogSpecies, setCatalogSpecies] = useState<AdminRewardCatalogSpecies[]>([]);
  const [catalogState, setCatalogState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [preview, setPreview] = useState<AdminBatchRewardPreview | null>(null);
  const [previewRequestId, setPreviewRequestId] = useState<string | null>(null);
  const [executeRequestId, setExecuteRequestId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmDraft | null>(null);
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'previewing' }
    | { kind: 'previewed'; text: string }
    | { kind: 'executing' }
    | { kind: 'success'; text: string }
    | { kind: 'error'; text: string }
  >({ kind: 'idle' });
  // uma prévia por clique e um envio por SIM: as travas nascem no primeiro uso e abrem quando a resposta chega
  const previewLatch = useRef<ActionLatch | null>(null);
  const sendLatch = useRef<ActionLatch | null>(null);
  // enquanto a prévia ou o envio andam, os campos ficam travados e nada zera o pedido em voo
  const locked = state.kind === 'previewing' || state.kind === 'executing';

  const canUse = canUseBatch(capabilities);
  const rewardKinds = useMemo(() => rewardKindsFor(capabilities), [capabilities]);
  const canUseProgression = rewardKinds.some((kind) => kind.value === 'PROGRESSION');
  const canUseWallet = rewardKinds.some((kind) => kind.value === 'WALLET');
  const canUseItem = rewardKinds.some((kind) => kind.value === 'ITEM');
  const canUsePokedexSeen = rewardKinds.some((kind) => kind.value === 'POKEDEX_SEEN');

  const signedDelta = form.direction === 'REMOVE' ? `-${form.amount}` : form.amount;

  const show = (next: { kind: 'previewed' | 'success' | 'error'; text: string }) => {
    setState(next);
    announce(next.text);
  };

  const invalidatePreview = () => {
    setPreview(null);
    setPreviewRequestId(null);
    setExecuteRequestId(null);
    setConfirm(null);
    setState({ kind: 'idle' });
  };

  const edit = (patch: Partial<BatchForm>) => {
    if (locked) return;
    setForm((current) => ({ ...current, ...patch }));
    invalidatePreview();
  };

  useEffect(() => {
    if (!canUse || form.targetMode !== 'SELECTED') return;
    let active = true;
    setSearchState('loading');
    void searchAdminPlayers({ status: 'ACTIVE', limit: 50 })
      .then((result) => {
        if (!active) return;
        if (result.status !== 'ok') {
          setPlayers([]);
          setSearchState('error');
          return;
        }
        setPlayers(result.players);
        setSearchState('idle');
      })
      .catch(() => {
        if (active) setSearchState('error');
      });

    return () => {
      active = false;
    };
  }, [canUse, form.targetMode]);

  useEffect(() => {
    if (!canUse || (!canUseWallet && !canUseItem && !canUsePokedexSeen)) return;
    let active = true;
    setCatalogState('loading');
    void getAdminRewardCatalog()
      .then((result) => {
        if (!active) return;
        if (result.status !== 'ok') {
          setCatalogItems([]);
          setCatalogCurrencies([]);
          setCatalogSpecies([]);
          setCatalogState('error');
          return;
        }
        setCatalogItems(result.items);
        setCatalogCurrencies(result.currencies);
        setCatalogSpecies(result.species);
        setForm((current) => ({
          ...current,
          currencyId: current.currencyId || result.currencies[0]?.currencyId || '',
          itemId: current.itemId || result.items[0]?.itemId || '',
          speciesId: current.speciesId || result.species[0]?.speciesId || '',
        }));
        setCatalogState('idle');
      })
      .catch(() => {
        if (active) setCatalogState('error');
      });

    return () => {
      active = false;
    };
  }, [canUse, canUseItem, canUsePokedexSeen, canUseWallet]);

  useEffect(() => {
    const kind = form.rewardKind;
    if (kind === 'PROGRESSION' && canUseProgression) return;
    if (kind === 'WALLET' && canUseWallet) return;
    if (kind === 'ITEM' && canUseItem) return;
    if (kind === 'POKEDEX_SEEN' && canUsePokedexSeen) return;
    const first = rewardKinds[0]?.value;
    if (first) setForm((current) => ({ ...current, rewardKind: first }));
  }, [
    canUseItem,
    canUsePokedexSeen,
    canUseProgression,
    canUseWallet,
    form.rewardKind,
    rewardKinds,
  ]);

  const search = async (event: FormEvent) => {
    event.preventDefault();
    if (searchState === 'loading') return;
    setSearchState('loading');
    try {
      const result = await searchAdminPlayers({
        query,
        status: 'ACTIVE',
        limit: 50,
      });
      if (result.status !== 'ok') {
        setPlayers([]);
        setSearchState('error');
        announce(SEARCH_ERROR);
        return;
      }
      setPlayers(result.players);
      setSearchState('idle');
      announce(
        result.players.length === 0
          ? 'Nenhum jogador ativo encontrado.'
          : `${playersCount(result.players.length)} na lista.`,
      );
    } catch {
      setSearchState('error');
      announce(SEARCH_ERROR);
    }
  };

  const targetName = (): string => {
    if (form.rewardKind === 'WALLET') {
      return (
        catalogCurrencies.find((currency) => currency.currencyId === form.currencyId)
          ?.displayName ?? 'moeda'
      );
    }
    if (form.rewardKind === 'ITEM') {
      return catalogItems.find((item) => item.itemId === form.itemId)?.displayName ?? 'item';
    }
    if (form.rewardKind === 'POKEDEX_SEEN') {
      return (
        catalogSpecies.find((species) => species.speciesId === form.speciesId)?.displayName ??
        'espécie'
      );
    }
    return '';
  };

  const canPrepare = !(
    (form.rewardKind === 'WALLET' && !form.currencyId) ||
    (form.rewardKind === 'ITEM' && !form.itemId) ||
    (form.rewardKind === 'POKEDEX_SEEN' && !form.speciesId)
  );

  const previewBatch = async () => {
    if (locked || !canPrepare) return;
    previewLatch.current ??= createActionLatch();
    if (!previewLatch.current.enter()) return;
    try {
      const requestId = previewRequestId ?? crypto.randomUUID();
      const built = buildBatchRewardPreviewRequest({
        requestId,
        target:
          form.targetMode === 'SELECTED'
            ? { kind: 'PLAYER_IDS', playerIds: form.selectedIds }
            : { kind: 'PLAYER_FILTER', status: form.filterStatus },
        reward:
          form.rewardKind === 'PROGRESSION'
            ? { kind: 'TRAINER_PROGRESSION', delta: signedDelta }
            : form.rewardKind === 'WALLET'
              ? { kind: 'WALLET', currencyId: form.currencyId, delta: signedDelta }
              : form.rewardKind === 'ITEM'
                ? { kind: 'ITEM', itemId: form.itemId, delta: signedDelta }
                : { kind: 'POKEDEX_SEEN', speciesId: form.speciesId, shiny: form.shinySeen },
        reason: form.reason,
      });

      if (!built.ok) {
        show({ kind: 'error', text: batchProblemText(built.message) });
        return;
      }

      if (previewRequestId === null) setPreviewRequestId(requestId);
      setState({ kind: 'previewing' });

      // a resposta só mexe no pedido guardado se ele ainda for este
      const settle = (outcome: 'success' | 'rejected' | 'denied' | 'network') =>
        setPreviewRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));

      try {
        const result = await runBatchRewardPreview(built.request);
        if (result.status === 'applied') {
          setPreview(result.value);
          settle('success');
          setExecuteRequestId(null);
          show({
            kind: 'previewed',
            text: 'Revisão pronta. Confira os jogadores e a recompensa antes de confirmar.',
          });
          return;
        }

        settle(result.status === 'denied' ? 'denied' : 'rejected');
        show({
          kind: 'error',
          text:
            result.status === 'denied'
              ? 'Sua sessão não possui autorização para criar este lote.'
              : adminBatchErrorMessage('preview', result.code),
        });
      } catch {
        settle('network');
        show({ kind: 'error', text: NETWORK_TEXT });
      }
    } finally {
      previewLatch.current.leave();
    }
  };

  const openConfirm = () => {
    if (preview === null || locked || state.kind === 'success') return;
    setConfirm({
      preview,
      reason: form.reason.trim(),
      players: playersCount(preview.targetCount),
      reward: rewardLine({
        kind: form.rewardKind,
        direction: form.direction,
        amount: form.amount,
        targetName: targetName(),
        shiny: form.shinySeen,
      }),
      chunks: chunksLine(preview.estimatedChunks, preview.chunkSize),
      danger: form.rewardKind !== 'POKEDEX_SEEN' && form.direction === 'REMOVE',
    });
  };

  const executeBatch = async (draft: ConfirmDraft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;
    try {
      const requestId = executeRequestId ?? crypto.randomUUID();
      const built = buildBatchRewardExecuteRequest({
        requestId,
        preview: draft.preview,
        reason: draft.reason,
      });
      if (!built.ok) {
        show({ kind: 'error', text: batchProblemText(built.message) });
        return;
      }

      if (executeRequestId === null) setExecuteRequestId(requestId);
      setState({ kind: 'executing' });

      const settle = (outcome: 'success' | 'rejected' | 'denied' | 'network') =>
        setExecuteRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));

      try {
        const result = await runBatchRewardExecution(built.request);
        if (result.status === 'applied') {
          settle('success');
          show({ kind: 'success', text: batchResultText(result.value) });
          return;
        }

        settle(result.status === 'denied' ? 'denied' : 'rejected');
        show({
          kind: 'error',
          text:
            result.status === 'denied'
              ? 'Sua sessão não possui autorização para executar este lote.'
              : adminBatchErrorMessage('execute', result.code),
        });
      } catch {
        settle('network');
        show({ kind: 'error', text: NETWORK_TEXT });
      }
    } finally {
      sendLatch.current.leave();
    }
  };

  const review: BatchReview | null = preview
    ? {
        players: playersCount(preview.targetCount),
        reward: rewardLine({
          kind: form.rewardKind,
          direction: form.direction,
          amount: form.amount,
          targetName: targetName(),
          shiny: form.shinySeen,
        }),
        chunks: chunksLine(preview.estimatedChunks, preview.chunkSize),
        sample: sampleNames(preview.sampleTargetIds, players, preview.targetCount),
        danger: form.rewardKind !== 'POKEDEX_SEEN' && form.direction === 'REMOVE',
      }
    : null;

  const feedback =
    state.kind === 'previewed' || state.kind === 'success'
      ? { tone: 'success' as const, text: state.text }
      : state.kind === 'error'
        ? { tone: 'error' as const, text: state.text }
        : null;

  return (
    <>
      <BatchTargetPanel
        form={form}
        query={query}
        players={players}
        searchState={searchState}
        locked={locked}
        onEdit={edit}
        onQuery={setQuery}
        onSearch={(event) => void search(event)}
      />
      <BatchRewardPanel
        form={form}
        kinds={rewardKinds}
        catalog={{
          state: catalogState,
          items: catalogItems,
          currencies: catalogCurrencies,
          species: catalogSpecies,
        }}
        locked={locked}
        onEdit={edit}
      />
      <BatchReviewPanel
        review={review}
        busy={
          state.kind === 'previewing'
            ? 'previewing'
            : state.kind === 'executing'
              ? 'executing'
              : null
        }
        sent={state.kind === 'success'}
        canPrepare={canPrepare}
        feedback={feedback}
        onPrepare={() => void previewBatch()}
        onConfirm={openConfirm}
      />

      {confirm ? (
        <DeskConfirm
          title="ENVIAR RECOMPENSA"
          subject={`Para ${confirm.players}`}
          lines={[
            { term: 'Quem recebe', value: confirm.players },
            { term: 'Recompensa', value: confirm.reward },
            { term: 'Envio', value: confirm.chunks },
          ]}
          reason={confirm.reason}
          yes="SIM"
          danger={confirm.danger}
          onAnswer={(yes) => {
            const draft = confirm;
            setConfirm(null);
            if (yes) void executeBatch(draft);
          }}
        />
      ) : null}
    </>
  );
}

export function AdminBatchRewardsPage() {
  const { state: admin, trainerName } = useDeskAccess();
  const capabilities = admin.status === 'admin' ? admin.admin.capabilities : NO_CAPABILITIES;
  return (
    <DeskGate state={admin} allowed={canUseBatch(capabilities)} loadingLabel="ABRINDO…">
      {admin.status === 'admin' ? (
        <ProfessorDesk
          module="economy"
          title="RECOMPENSAS EM MASSA"
          access={admin.admin}
          trainerName={trainerName}
        >
          <BatchRewardsDesk capabilities={capabilities} />
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}
