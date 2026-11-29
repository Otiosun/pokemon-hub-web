import { useEffect, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type ManualCase,
  type ManualCaseEvent,
  type ManualCaseProduct,
  type ManualCaseState,
  openManualCase,
  readCaseCatalog,
  readCaseEvents,
  readPlayerCases,
  updateManualCase,
} from '../../player-api/manualPremiumCasesClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { deskDate } from '../../professor/deskLabels';
import { nextRequestId, reasonHint } from '../../professor/deskRules';
import { recipientName } from '../../professor/premium/premiumView';

type Next = 'IN_PROGRESS' | 'CLOSED' | 'CANCELLED' | 'OPEN';
type Feedback = { tone: 'success' | 'error'; text: string } | null;
type Confirm =
  | { kind: 'open'; sku: string; title: string; quantity: number; note: string }
  | { kind: 'advance'; caseId: string; title: string; next: Next; note: string; attested: boolean };

const STATE: Record<ManualCaseState, string> = {
  OPEN: 'Aberto',
  IN_PROGRESS: 'Em atendimento',
  CLOSED: 'Encerrado pelo ADM',
  CANCELLED: 'Cancelado',
};
const NEXT_LABEL: Record<Next, string> = {
  IN_PROGRESS: 'Em atendimento',
  OPEN: 'Voltar para aberto',
  CLOSED: 'Encerrar acompanhamento',
  CANCELLED: 'Cancelar caso',
};
const stateLabel = (state: string) => STATE[state as ManualCaseState] ?? 'Outro estado';

export function AdminPremiumCasesPanel({
  playerId,
  playerName,
}: {
  playerId: string | null;
  playerName?: string | undefined;
}) {
  const announce = useDeskAnnounce();
  const [catalog, setCatalog] = useState<ManualCaseProduct[]>([]);
  const [cases, setCases] = useState<ManualCase[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [timeline, setTimeline] = useState<ManualCaseEvent[]>([]);
  const [sku, setSku] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [comment, setComment] = useState('');
  const [next, setNext] = useState<Next>('IN_PROGRESS');
  const [attested, setAttested] = useState(false);
  const [notice, setNotice] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const openIntent = useRef<{ caseId: string; eventId: string } | null>(null);
  const transitionId = useRef<string | null>(null);
  const sendLatch = useRef<ActionLatch | null>(null);
  const selected = cases.find((c) => c.id === selectedId);
  const product = catalog.find((c) => c.sku === sku);
  const who = recipientName(playerName);
  const openBlocked =
    busy ||
    !product ||
    quantity < 1 ||
    quantity > product.maxQuantity ||
    note.trim().length < 8 ||
    note.trim().length > 1400;
  const advanceBlocked =
    busy ||
    !selected ||
    next === selected.state ||
    comment.trim().length < (next === 'CLOSED' ? 20 : 8) ||
    comment.trim().length > 1400 ||
    (next === 'CLOSED' && !attested);

  useEffect(() => {
    let active = true;
    void readCaseCatalog()
      .then((rows) => {
        if (active) {
          setCatalog(rows);
          setSku(rows[0]?.sku ?? '');
        }
      })
      .catch(() => {
        if (active)
          setNotice({ tone: 'error', text: 'Catálogo de atendimento indisponível agora.' });
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    if (!playerId) return;
    void readPlayerCases(playerId)
      .then((rows) => {
        if (active) {
          setCases(rows);
          setSelectedId(rows[0]?.id ?? '');
        }
      })
      .catch(() => {
        if (active)
          setNotice({ tone: 'error', text: 'Não foi possível consultar os casos deste jogador.' });
      });
    return () => {
      active = false;
    };
  }, [playerId]);
  useEffect(() => {
    let active = true;
    setTimeline([]);
    if (selectedId)
      void readCaseEvents(selectedId)
        .then((rows) => {
          if (active) setTimeline(rows);
        })
        .catch(() => {
          if (active) setNotice({ tone: 'error', text: 'Histórico deste caso indisponível.' });
        });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const show = (value: NonNullable<Feedback>) => {
    setNotice(value);
    announce(value.text);
  };
  const resetOpen = () => {
    openIntent.current = null;
    setNotice(null);
    setConfirm(null);
  };
  const resetTransition = () => {
    transitionId.current = null;
    setAttested(false);
    setNotice(null);
    setConfirm(null);
  };

  const askOpen = () => {
    if (!playerId || !product || openBlocked) return;
    setConfirm({
      kind: 'open',
      sku: product.sku,
      title: product.title,
      quantity,
      note: note.trim(),
    });
  };
  const askAdvance = () => {
    if (!selected || advanceBlocked) return;
    setConfirm({
      kind: 'advance',
      caseId: selected.id,
      title: selected.title,
      next,
      note: comment.trim(),
      attested,
    });
  };

  const create = async (draft: Extract<Confirm, { kind: 'open' }>) => {
    if (!playerId || busy) return;
    setBusy(true);
    setNotice(null);
    openIntent.current ??= { caseId: crypto.randomUUID(), eventId: crypto.randomUUID() };
    const intent = openIntent.current;
    try {
      const created = await openManualCase({
        ...intent,
        playerId,
        sku: draft.sku,
        quantity: draft.quantity,
        note: draft.note,
      });
      const updated = await readPlayerCases(playerId);
      setCases(updated);
      setSelectedId(created.case.id);
      show({
        tone: 'success',
        text: created.replayed
          ? 'Este caso já estava registrado.'
          : 'Caso aberto. Nenhum benefício foi concedido automaticamente.',
      });
      setNote('');
      // só zera se o pedido guardado ainda for este
      if (openIntent.current === intent) openIntent.current = null;
    } catch {
      show({
        tone: 'error',
        text: 'Abertura não confirmada. Confira a lista; tente novamente sem alterar os dados para não duplicar.',
      });
    } finally {
      setBusy(false);
    }
  };
  const advance = async (draft: Extract<Confirm, { kind: 'advance' }>) => {
    const selected = cases.find((c) => c.id === draft.caseId);
    if (!selected || busy) return;
    setBusy(true);
    setNotice(null);
    transitionId.current ??= crypto.randomUUID();
    const id = transitionId.current;
    try {
      const result = await updateManualCase({
        caseId: draft.caseId,
        eventId: id,
        expectedRevision: selected.revision,
        nextState: draft.next,
        note: draft.note,
        attested: draft.next === 'CLOSED' ? draft.attested : false,
      });
      setCases((rows) => rows.map((c) => (c.id === result.case.id ? result.case : c)));
      setTimeline(await readCaseEvents(selected.id));
      show({
        tone: 'success',
        text: result.replayed
          ? 'Atualização já registrada.'
          : 'Etapa registrada no histórico do caso.',
      });
      setComment('');
      setAttested(false);
      if (transitionId.current === id) transitionId.current = nextRequestId(id, 'success');
    } catch {
      show({
        tone: 'error',
        text: 'Atualização não confirmada. Confira o histórico antes de registrar de novo.',
      });
    } finally {
      setBusy(false);
    }
  };

  const answer = (yes: boolean) => {
    const draft = confirm;
    setConfirm(null);
    if (!yes || !draft) return;
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;
    const run = draft.kind === 'open' ? create(draft) : advance(draft);
    void run.finally(() => sendLatch.current?.leave());
  };

  return (
    <DeskPanel title="CASOS DE ATENDIMENTO" note="Entrega assistida, com etapas humanas.">
      <p className="pd-premium-intro">
        Abra um caso para Pokémon Gênesis, ovos, saves, packs e benefícios que exigem etapas
        humanas. Um caso <strong>não confirma compra</strong>, não entrega recompensas sozinho e não
        altera pagamentos. Encerrar significa apenas que o ADM declarou ter concluído o
        acompanhamento.
      </p>
      {!playerId ? (
        <p className="pd-empty">Escolha o jogador no passo 1.</p>
      ) : (
        <div className="pd-premium-cases">
          <form
            className="pd-premium-form"
            onSubmit={(e) => {
              e.preventDefault();
              askOpen();
            }}
          >
            <h3 className="pd-premium-subtitle">
              <PlateText text="ABRIR CASO" />
            </h3>
            <fieldset className="pd-premium-set" inert={busy} aria-disabled={busy}>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="GAMEPASS" />
                </span>
                <select
                  className="pd-input"
                  value={sku}
                  onChange={(e) => {
                    resetOpen();
                    setSku(e.target.value);
                    setQuantity(1);
                  }}
                >
                  {catalog.map((c) => (
                    <option key={c.sku} value={c.sku}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="QUANTIDADE" />
                </span>
                <input
                  className="pd-input pd-num"
                  type="number"
                  min={1}
                  max={product?.maxQuantity ?? 1}
                  step={1}
                  value={quantity}
                  readOnly={busy}
                  onChange={(e) => {
                    resetOpen();
                    setQuantity(Number(e.target.value));
                  }}
                />
              </label>
              <label className="pd-field pd-premium-wide">
                <span className="pd-field-label">
                  <PlateText text="PRÓXIMO PASSO" />
                </span>
                <span className="pd-hint">O que precisa ser entregue e o próximo passo</span>
                <textarea
                  className="pd-input pd-textarea"
                  rows={3}
                  minLength={8}
                  maxLength={1400}
                  value={note}
                  readOnly={busy}
                  placeholder="Ex.: Gênesis — receber conceito, validar espécie e publicar após revisão"
                  onChange={(e) => {
                    resetOpen();
                    setNote(e.target.value);
                  }}
                />
                <span className="pd-hint">{reasonHint(note, 8, 1400)}</span>
              </label>
            </fieldset>
            <div className="pd-adjust-actions">
              <button type="submit" className="pd-btn pd-btn-go" aria-disabled={openBlocked}>
                <PlateText text={busy ? 'ABRINDO…' : 'ABRIR CASO DE ENTREGA'} />
              </button>
            </div>
          </form>

          <div className="pd-premium-history">
            <h3 className="pd-premium-subtitle">
              <PlateText text="CASOS DO TREINADOR" />
            </h3>
            {cases.length === 0 ? (
              <p className="pd-empty">Nenhum caso registrado.</p>
            ) : (
              <ul className="pd-premium-case-list">
                {cases.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="pd-premium-case"
                      aria-pressed={selectedId === c.id}
                      aria-disabled={busy}
                      onClick={() => {
                        if (busy) return;
                        setSelectedId(c.id);
                        resetTransition();
                      }}
                    >
                      <strong className="pd-wrap">
                        {c.quantity}× {c.title}
                      </strong>
                      <span className="pd-list-note">{stateLabel(c.state)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {selected ? (
            <div className="pd-premium-form">
              <h3 className="pd-premium-subtitle">
                <PlateText text="CASO ESCOLHIDO" />
              </h3>
              <p className="pd-premium-preview pd-wrap">
                <strong>{selected.title}</strong> · Situação: {stateLabel(selected.state)}
              </p>
              <div className="pd-premium-timeline">
                <h4 className="pd-premium-minor">Registro auditável</h4>
                {timeline.length === 0 ? (
                  <p className="pd-empty">Nenhuma etapa registrada ainda.</p>
                ) : (
                  <ul className="pd-list">
                    {timeline.map((e) => (
                      <li key={e.id} className="pd-list-item">
                        <strong>{stateLabel(e.nextState)}</strong>
                        <span className="pd-wrap">{e.note}</span>
                        <span className="pd-list-note">{deskDate(e.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {selected.state === 'OPEN' || selected.state === 'IN_PROGRESS' ? (
                <>
                  <fieldset className="pd-premium-set" inert={busy} aria-disabled={busy}>
                    <label className="pd-field">
                      <span className="pd-field-label">
                        <PlateText text="PRÓXIMO ESTADO" />
                      </span>
                      <select
                        className="pd-input"
                        value={next}
                        onChange={(e) => {
                          resetTransition();
                          setNext(e.target.value as Next);
                        }}
                      >
                        <option value="IN_PROGRESS">Em atendimento</option>
                        <option value="OPEN">Voltar para aberto</option>
                        <option value="CLOSED">Encerrar acompanhamento</option>
                        <option value="CANCELLED">Cancelar caso</option>
                      </select>
                    </label>
                    <label className="pd-field pd-premium-wide">
                      <span className="pd-field-label">
                        <PlateText text="RELATO DA ETAPA" />
                      </span>
                      <span className="pd-hint">Relato da etapa ou evidência da conclusão</span>
                      <textarea
                        className="pd-input pd-textarea"
                        rows={3}
                        value={comment}
                        minLength={8}
                        maxLength={1400}
                        readOnly={busy}
                        onChange={(e) => {
                          resetTransition();
                          setComment(e.target.value);
                        }}
                      />
                      <span className="pd-hint">
                        {reasonHint(comment, next === 'CLOSED' ? 20 : 8, 1400)}
                      </span>
                    </label>
                    {next === 'CLOSED' ? (
                      <label className="pd-premium-check pd-premium-wide">
                        <input
                          type="checkbox"
                          checked={attested}
                          onChange={(e) => setAttested(e.target.checked)}
                        />
                        <span>
                          Atesto pessoalmente que conferi a conclusão. Isso não executa nem prova
                          uma concessão automática.
                        </span>
                      </label>
                    ) : null}
                  </fieldset>
                  <div className="pd-adjust-actions">
                    <button
                      type="button"
                      className={next === 'CANCELLED' ? 'pd-btn pd-btn-danger' : 'pd-btn pd-btn-go'}
                      aria-disabled={advanceBlocked}
                      onClick={askAdvance}
                    >
                      <PlateText text={busy ? 'SALVANDO…' : 'REGISTRAR ETAPA'} />
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
      {notice ? (
        <p className="pd-feedback" data-tone={notice.tone}>
          {notice.text}
        </p>
      ) : null}
      {confirm ? (
        <DeskConfirm
          title={confirm.kind === 'open' ? 'ABRIR CASO' : 'REGISTRAR ETAPA'}
          lines={
            confirm.kind === 'open'
              ? [
                  { term: 'Destinatário', value: who },
                  { term: 'Gamepass', value: confirm.title },
                  { term: 'Quantidade', value: String(confirm.quantity) },
                ]
              : [
                  { term: 'Destinatário', value: who },
                  { term: 'Caso', value: confirm.title },
                  { term: 'Próximo estado', value: NEXT_LABEL[confirm.next] },
                  ...(confirm.next === 'CLOSED'
                    ? [{ term: 'Atestado', value: 'Conferi a conclusão pessoalmente' }]
                    : []),
                ]
          }
          reason={confirm.note}
          yes={
            confirm.kind === 'open'
              ? 'ABRIR'
              : confirm.next === 'CANCELLED'
                ? 'CANCELAR CASO'
                : 'REGISTRAR'
          }
          danger={confirm.kind === 'advance' && confirm.next === 'CANCELLED'}
          onAnswer={answer}
        />
      ) : null}
    </DeskPanel>
  );
}
