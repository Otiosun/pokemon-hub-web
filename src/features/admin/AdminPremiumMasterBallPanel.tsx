import { useEffect, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  deliverMasterBallPack,
  type MasterBallCatalog,
  readMasterBallCatalog,
} from '../../player-api/manualPremiumMasterBallClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { nextRequestId, reasonHint } from '../../professor/deskRules';
import { recipientName } from '../../professor/premium/premiumView';

type Feedback = { tone: 'success' | 'error'; text: string } | null;
type Draft = { quantity: number; reason: string; name: string };

/** Commercial product delivery; distinct from generic items and human pack cases. */
export function AdminPremiumMasterBallPanel({
  playerId,
  playerName,
}: {
  playerId: string | null;
  playerName?: string | undefined;
}) {
  const announce = useDeskAnnounce();
  const [catalog, setCatalog] = useState<MasterBallCatalog | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Feedback>(null);
  const [confirm, setConfirm] = useState<Draft | null>(null);
  const requestId = useRef<string | null>(null);
  const sendLatch = useRef<ActionLatch | null>(null);
  const available = catalog?.available === true && catalog.item !== null;
  const valid = Boolean(
    available &&
      playerId &&
      Number.isSafeInteger(quantity) &&
      quantity >= 1 &&
      quantity <= 20 &&
      reason.trim().length >= 8 &&
      reason.trim().length <= 400,
  );
  const who = recipientName(playerName);

  useEffect(() => {
    let active = true;
    void readMasterBallCatalog()
      .then((result) => {
        if (active) setCatalog(result);
      })
      .catch(() => {
        if (active)
          setNotice({
            tone: 'error',
            text: 'Entrega de Master Ball indisponível agora. Nenhuma concessão possível.',
          });
      });
    return () => {
      active = false;
    };
  }, []);

  const show = (next: NonNullable<Feedback>) => {
    setNotice(next);
    announce(next.text);
  };

  const changed = () => {
    requestId.current = null;
    setConfirmed(false);
    setNotice(null);
    setConfirm(null);
  };

  const open = () => {
    if (!available || !playerId || !valid || !confirmed || busy) return;
    setConfirm({ quantity, reason, name: catalog?.item?.displayName ?? 'Master Ball' });
  };

  const deliver = async (draft: Draft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;
    if (!playerId || busy) {
      sendLatch.current.leave();
      return;
    }
    setBusy(true);
    setNotice(null);
    // Uncertain retries reuse the same UUID; confirmed completion clears it.
    requestId.current ??= crypto.randomUUID();
    const id = requestId.current;
    try {
      const outcome = await deliverMasterBallPack({
        requestId: id,
        playerId,
        quantity: draft.quantity,
        reason: draft.reason,
      });
      if (outcome.kind === 'APPLIED') {
        // só zera se o ID guardado ainda for este (nenhuma edição o trocou no meio)
        if (requestId.current === id) requestId.current = nextRequestId(id, 'success');
        setConfirmed(false);
        show({
          tone: 'success',
          text: outcome.replayed
            ? 'Entrega já registrada; sem duplicação.'
            : 'Master Ball adicionada ao inventário e registrada na auditoria.',
        });
      } else {
        if (outcome.code === 'NOT_PUBLISHED') {
          setCatalog(null);
          setConfirmed(false);
        }
        show({
          tone: 'error',
          text: {
            UNAUTHORIZED: 'Sua sessão do Hub expirou. Nenhuma concessão confirmada.',
            FORBIDDEN: 'Apenas o dono autorizado pode entregar.',
            UNAVAILABLE: 'Entregas Premium indisponíveis agora. Nenhuma concessão confirmada.',
            NOT_PUBLISHED:
              'Master Ball indisponível no catálogo publicado. A entrega foi bloqueada.',
            REJECTED: 'Entrega recusada; confira a auditoria antes de repetir.',
          }[outcome.code],
        });
      }
    } catch {
      show({
        tone: 'error',
        text: 'Resultado incerto. Confira a auditoria; repetir com os mesmos dados não duplica a entrega.',
      });
    } finally {
      setBusy(false);
      sendLatch.current.leave();
    }
  };

  return (
    <DeskPanel title="MASTER BALL" note="Uma Master Ball por unidade (máximo 20).">
      <p className="pd-premium-intro">
        O próprio servidor identifica o item na versão publicada; esta tela{' '}
        <strong>não escolhe o item nem confirma pagamento</strong>.
      </p>
      {!catalog ? (
        notice ? null : (
          <p className="pd-empty">Consultando disponibilidade do catálogo publicado…</p>
        )
      ) : !available ? (
        <p className="pd-empty">
          Nenhuma Master Ball única e publicada encontrada. A entrega fica bloqueada.
        </p>
      ) : !playerId ? (
        <p className="pd-empty">Escolha o jogador no passo 1.</p>
      ) : (
        <div className="pd-premium-form">
          <fieldset className="pd-premium-set" inert={busy} aria-disabled={busy}>
            <p className="pd-premium-preview pd-wrap pd-premium-wide">
              <strong>Item conferido no servidor:</strong> {catalog.item?.displayName} · 1 por
              unidade · Destinatário: {who}.
            </p>
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="QUANTIDADE" />
              </span>
              <input
                className="pd-input pd-num"
                type="number"
                min={1}
                max={20}
                step={1}
                value={quantity}
                readOnly={busy}
                onChange={(event) => {
                  changed();
                  setQuantity(Number(event.target.value));
                }}
              />
            </label>
            <label className="pd-field pd-premium-wide">
              <span className="pd-field-label">
                <PlateText text="MOTIVO" />
              </span>
              <span className="pd-hint">Motivo ou atendimento</span>
              <textarea
                className="pd-input pd-textarea"
                rows={3}
                minLength={8}
                maxLength={400}
                value={reason}
                readOnly={busy}
                placeholder="Ex.: Compra conferida externamente, Master Ball, 2 unidades."
                onChange={(event) => {
                  changed();
                  setReason(event.target.value);
                }}
              />
              <span className="pd-hint">{reasonHint(reason, 8, 400)}</span>
            </label>
            <label className="pd-premium-check pd-premium-wide">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              <span>
                Conferi o treinador, a Master Ball, a quantidade e a justificativa. Autorizo esta
                entrega individual.
              </span>
            </label>
          </fieldset>
          {!valid && !busy ? (
            <p className="pd-hint">
              Informe uma justificativa de 8 a 400 caracteres e uma quantidade permitida.
            </p>
          ) : null}
          <div className="pd-adjust-actions">
            <button
              type="button"
              className="pd-btn pd-btn-go"
              aria-disabled={!valid || !confirmed || busy}
              onClick={open}
            >
              <PlateText text={busy ? 'APLICANDO…' : 'ENTREGAR MASTER BALL'} />
            </button>
          </div>
        </div>
      )}
      {notice ? (
        <p className="pd-feedback" data-tone={notice.tone}>
          {notice.text}
        </p>
      ) : null}
      {confirm ? (
        <DeskConfirm
          title="ENTREGAR MASTER BALL"
          lines={[
            { term: 'Destinatário', value: who },
            { term: 'Item', value: confirm.name },
            { term: 'Quantidade', value: String(confirm.quantity) },
          ]}
          reason={confirm.reason.trim()}
          yes="ENTREGAR"
          onAnswer={(yes) => {
            const draft = confirm;
            setConfirm(null);
            if (yes) void deliver(draft);
          }}
        />
      ) : null}
    </DeskPanel>
  );
}
