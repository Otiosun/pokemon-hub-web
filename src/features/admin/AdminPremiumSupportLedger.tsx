import { useEffect, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  addPremiumSupportEvent,
  getPremiumSupportEvents,
  type PremiumSupportEvent,
  type PremiumSupportEventKind,
} from '../../player-api/playerPortalAdminPremiumSupportClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { deskDate } from '../../professor/deskLabels';
import { nextRequestId, reasonHint } from '../../professor/deskRules';
import { premiumErrorText, recipientName } from '../../professor/premium/premiumView';

type LedgerState =
  | { status: 'choose' | 'loading' | 'unavailable' | 'forbidden' | 'unauthenticated' }
  | { status: 'ok'; events: PremiumSupportEvent[] }
  | { status: 'error'; message: string };

type Draft = { kind: PremiumSupportEventKind; orderId: string; note: string };

const NAMES: Record<PremiumSupportEventKind, string> = {
  NOTE: 'Observação',
  REVIEW: 'Em análise',
  RESOLVED: 'Atendimento resolvido',
};

export function AdminPremiumSupportLedger({
  playerId,
  playerName,
}: {
  playerId: string | null;
  playerName: string | null;
}) {
  const announce = useDeskAnnounce();
  const [state, setState] = useState<LedgerState>({ status: 'choose' });
  const [kind, setKind] = useState<PremiumSupportEventKind>('NOTE');
  const [note, setNote] = useState('');
  const [orderId, setOrderId] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState<Draft | null>(null);
  // Retry after a lost response must NOT create a second ledger entry.
  const requestId = useRef<string | null>(null);
  const sendLatch = useRef<ActionLatch | null>(null);
  const blocked = saving || state.status !== 'ok' || note.trim().length < 8;
  const who = recipientName(playerName ?? undefined);

  useEffect(() => {
    if (!playerId) {
      setState({ status: 'choose' });
      return;
    }
    let active = true;
    setState({ status: 'loading' });
    void getPremiumSupportEvents(playerId)
      .then((result) => {
        if (active) setState(result);
      })
      .catch((error: unknown) => {
        if (active)
          setState({
            status: 'error',
            message: premiumErrorText(
              error instanceof Error ? error.message : '',
              'Falha ao consultar os atendimentos.',
            ),
          });
      });
    return () => {
      active = false;
    };
  }, [playerId]);

  const changeDraft = () => {
    requestId.current = null;
    setSubmitError('');
    setSaved(false);
    setConfirm(null);
  };

  const fail = (text: string) => {
    setSubmitError(text);
    announce(text);
  };

  const ask = () => {
    if (!playerId || blocked) return;
    setConfirm({ kind, orderId, note });
  };

  const save = async (draft: Draft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;
    if (!playerId || saving) {
      sendLatch.current.leave();
      return;
    }
    setSaving(true);
    setSubmitError('');
    setSaved(false);
    requestId.current ??= crypto.randomUUID();
    const id = requestId.current;
    try {
      const result = await addPremiumSupportEvent(playerId, {
        eventId: id,
        orderId: draft.orderId.trim() || null,
        kind: draft.kind,
        body: draft.note,
      });
      if (result.status !== 'saved') {
        const messages: Record<Exclude<typeof result.status, 'saved'>, string> = {
          unavailable: 'O registro de atendimentos ainda não está disponível neste ambiente.',
          forbidden: 'Você não tem permissão de dono para registrar atendimento.',
          unauthenticated: 'Sua sessão expirou. Entre novamente no Hub.',
          invalid: 'Confira o código do pedido e o texto da observação.',
          conflict: 'Esta solicitação já foi utilizada com outro conteúdo. Reabra o atendimento.',
        };
        fail(messages[result.status]);
        return;
      }
      if (requestId.current === id) requestId.current = nextRequestId(id, 'success');
      setNote('');
      setKind('NOTE');
      setOrderId('');
      setSaved(true);
      announce('Atendimento registrado no histórico oficial.');
      // The POST is authoritative: present the saved event even if the follow-up
      // GET fails. Never suggest that a successfully persisted note was lost.
      setState((current) =>
        current.status === 'ok'
          ? {
              status: 'ok',
              events: [
                result.event,
                ...current.events.filter((item) => item.id !== result.event.id),
              ],
            }
          : current,
      );
      try {
        const refreshed = await getPremiumSupportEvents(playerId);
        if (refreshed.status === 'ok') setState(refreshed);
      } catch {
        // The successful write remains visible until the next history refresh.
      }
    } catch (error) {
      fail(
        premiumErrorText(
          error instanceof Error ? error.message : '',
          'Não foi possível salvar. Tente novamente.',
        ),
      );
    } finally {
      setSaving(false);
      sendLatch.current.leave();
    }
  };

  return (
    <DeskPanel title="HISTÓRICO DE ATENDIMENTO" note="Registro permanente, ligado a quem escreveu.">
      {!playerId ? (
        <p className="pd-empty">Escolha o jogador no passo 1.</p>
      ) : (
        <div className="pd-premium-ledger">
          <div className="pd-premium-history">
            <h3 className="pd-premium-subtitle">
              <PlateText text="LINHA DO TEMPO" />
            </h3>
            {state.status === 'loading' ? <p className="pd-empty">Consultando histórico…</p> : null}
            {state.status === 'unavailable' ? (
              <p className="pd-warn">
                Histórico de atendimento indisponível agora. Nada foi inventado.
              </p>
            ) : null}
            {state.status === 'forbidden' || state.status === 'unauthenticated' ? (
              <p className="pd-warn">Acesso negado. Esta área exige a sessão do dono.</p>
            ) : null}
            {state.status === 'error' ? <p className="pd-warn">{state.message}</p> : null}
            {state.status === 'ok' && state.events.length === 0 ? (
              <p className="pd-empty">Ainda não há registros de atendimento para {who}.</p>
            ) : null}
            {state.status === 'ok' && state.events.length > 0 ? (
              <ul className="pd-list">
                {state.events.map((item) => (
                  <li className="pd-list-item" key={item.id}>
                    <span className="pd-list-pair">
                      <strong>{NAMES[item.kind] ?? 'Outro registro'}</strong>
                      <time className="pd-list-note" dateTime={item.createdAt}>
                        {deskDate(item.createdAt)}
                      </time>
                    </span>
                    <span className="pd-wrap">{item.body}</span>
                    <span className="pd-list-note">
                      {item.orderId ? 'Ligado a um pedido' : 'Atendimento geral'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <form
            className="pd-premium-form"
            onSubmit={(event) => {
              event.preventDefault();
              ask();
            }}
          >
            <h3 className="pd-premium-subtitle">
              <PlateText text="NOVO REGISTRO" />
            </h3>
            <fieldset className="pd-premium-set" inert={saving} aria-disabled={saving}>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="ETAPA" />
                </span>
                <select
                  id="premium-ledger-kind"
                  className="pd-input"
                  value={kind}
                  onChange={(event) => {
                    changeDraft();
                    setKind(event.currentTarget.value as PremiumSupportEventKind);
                  }}
                >
                  <option value="NOTE">Observação</option>
                  <option value="REVIEW">Em análise</option>
                  <option value="RESOLVED">Atendimento resolvido</option>
                </select>
              </label>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="PEDIDO" />
                </span>
                <span className="pd-hint">Código do pedido (opcional)</span>
                <input
                  id="premium-ledger-order"
                  className="pd-input"
                  value={orderId}
                  readOnly={saving}
                  placeholder="Ligar a um pedido deste jogador"
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => {
                    changeDraft();
                    setOrderId(event.currentTarget.value);
                  }}
                />
              </label>
              <label className="pd-field pd-premium-wide">
                <span className="pd-field-label">
                  <PlateText text="OBSERVAÇÃO" />
                </span>
                <textarea
                  id="premium-ledger-note"
                  className="pd-input pd-textarea"
                  rows={5}
                  value={note}
                  readOnly={saving}
                  minLength={8}
                  maxLength={1400}
                  required
                  placeholder="Descreva a solicitação, o que foi verificado e a orientação dada."
                  onChange={(event) => {
                    changeDraft();
                    setNote(event.currentTarget.value);
                  }}
                />
                <span className="pd-hint">{reasonHint(note, 8, 1400)}</span>
              </label>
            </fieldset>
            <p className="pd-hint">
              As notas são permanentes, ligadas a quem as escreveu, e não podem ser apagadas pela
              Central.
            </p>
            <div className="pd-adjust-actions">
              <button type="submit" className="pd-btn pd-btn-go" aria-disabled={blocked}>
                <PlateText text={saving ? 'SALVANDO…' : 'REGISTRAR ATENDIMENTO'} />
              </button>
            </div>
            {submitError ? (
              <p className="pd-feedback" data-tone="error">
                {submitError}
              </p>
            ) : null}
            {saved ? (
              <p className="pd-feedback" data-tone="success">
                Atendimento registrado no histórico oficial.
              </p>
            ) : null}
            <p className="pd-hint">
              Resolver um atendimento não registra pagamento nem entrega XP 2×. Essas operações
              continuam separadas.
            </p>
          </form>
        </div>
      )}
      {confirm ? (
        <DeskConfirm
          title="REGISTRAR ATENDIMENTO"
          lines={[
            { term: 'Jogador', value: who },
            { term: 'Etapa', value: NAMES[confirm.kind] },
            {
              term: 'Pedido',
              value: confirm.orderId.trim() ? 'Ligado a um pedido' : 'Atendimento geral',
            },
          ]}
          reason={confirm.note.trim()}
          yes="REGISTRAR"
          onAnswer={(yes) => {
            const draft = confirm;
            setConfirm(null);
            if (yes) void save(draft);
          }}
        />
      ) : null}
    </DeskPanel>
  );
}
