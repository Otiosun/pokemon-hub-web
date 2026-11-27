import { useEffect, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type DeliveryProduct,
  type ManualDeliveryEntry,
  readManualDeliveryCatalog,
  readManualDeliveryHistory,
  submitManualDelivery,
} from '../../player-api/manualPremiumDeliveryClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { deskDate } from '../../professor/deskLabels';
import { reasonHint } from '../../professor/deskRules';
import { daysLabel, recipientName } from '../../professor/premium/premiumView';

type Feedback = { tone: 'success' | 'error'; text: string } | null;
type Draft = { sku: string; title: string; quantity: number; reason: string; duration: string };

function durationText(product: DeliveryProduct, quantity: number): string {
  return product.durationSecondsPerUnit
    ? `${daysLabel(Math.round((product.durationSecondsPerUnit * quantity) / 86400))} de benefício`
    : 'permanente';
}

export function AdminPremiumDeliveryPanel({
  playerId,
  playerName,
}: {
  playerId: string | null;
  playerName?: string | undefined;
}) {
  const announce = useDeskAnnounce();
  const [products, setProducts] = useState<DeliveryProduct[]>([]);
  const [history, setHistory] = useState<ManualDeliveryEntry[]>([]);
  const [historyState, setHistoryState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [sku, setSku] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [status, setStatus] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState<Draft | null>(null);
  const intent = useRef<string | null>(null);
  // um SIM = um pedido: a trava nasce no primeiro uso e só abre quando a resposta chega
  const sendLatch = useRef<ActionLatch | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const checkRef = useRef<HTMLInputElement>(null);
  const selected = products.find((p) => p.sku === sku);
  const reasonLength = reason.trim().length;
  const reasonValid = reasonLength >= 8 && reasonLength <= 400;
  const quantityValid =
    Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= (selected?.maxQuantity ?? 0);
  const valid = Boolean(playerId && selected && quantityValid && reasonValid);
  const missing = !reasonValid
    ? `Escreva um motivo verificável (mínimo de 8 caracteres; faltam ${Math.max(0, 8 - reasonLength)}).`
    : !quantityValid
      ? 'Confira a quantidade permitida para este benefício.'
      : !confirmed
        ? 'Marque a confirmação para habilitar a entrega.'
        : null;
  const who = recipientName(playerName);

  useEffect(() => {
    let active = true;
    void readManualDeliveryCatalog()
      .then((data) => {
        if (active) {
          setProducts(data);
          setSku(data[0]?.sku ?? '');
        }
      })
      .catch(() => {
        if (active)
          setStatus({
            tone: 'error',
            text: 'Catálogo indisponível. Nenhuma entrega foi autorizada.',
          });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setHistory([]);
    setHistoryState(playerId ? 'loading' : 'idle');
    if (playerId) {
      void readManualDeliveryHistory(playerId)
        .then((data) => {
          if (active) {
            setHistory(data);
            setHistoryState('ready');
          }
        })
        .catch(() => {
          if (active) setHistoryState('error');
        });
    }
    return () => {
      active = false;
    };
  }, [playerId]);

  const show = (next: NonNullable<Feedback>) => {
    setStatus(next);
    announce(next.text);
  };

  const reset = () => {
    // A changed input is a different owner decision. Failed/uncertain HTTP
    // responses retain the SAME requestId for safe retries.
    intent.current = null;
    setConfirmed(false);
    setStatus(null);
    setConfirm(null);
  };

  const open = () => {
    if (!playerId || !selected || !valid || !confirmed || busy) return;
    setConfirm({
      sku: selected.sku,
      title: selected.title,
      quantity,
      reason,
      duration: durationText(selected, quantity),
    });
  };

  const deliver = async (draft: Draft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;
    if (!playerId || busy) {
      sendLatch.current.leave();
      return;
    }
    setBusy(true);
    setStatus(null);
    intent.current ??= crypto.randomUUID();
    const id = intent.current;
    try {
      const result = await submitManualDelivery({
        requestId: id,
        playerId,
        sku: draft.sku,
        quantity: draft.quantity,
        reason: draft.reason,
      });
      if (result.status === 'applied') {
        // o botão volta a ficar desabilitado sem a caixa marcada: o foco vai para a caixa, nunca para o <body>
        if (document.activeElement === buttonRef.current) checkRef.current?.focus();
        setConfirmed(false);
        show({
          tone: 'success',
          text: result.replayed
            ? 'Entrega já registrada anteriormente. Nenhum benefício duplicado.'
            : 'Entrega aplicada ao jogador e registrada no histórico.',
        });
        try {
          const updatedHistory = await readManualDeliveryHistory(playerId);
          setHistory(updatedHistory);
          setHistoryState('ready');
        } catch {
          setHistoryState('error');
          // Successful delivery is still confirmed; audit reload failing does not undo it.
        }
        // Do NOT clear the intent on success: the next delivery requires an
        // explicit input change, avoiding accidental re-issuance on another click.
      } else {
        show({
          tone: 'error',
          text: {
            unavailable: 'Entregas indisponíveis agora. Nada foi confirmado.',
            forbidden: 'Sua conta não é a do dono autorizado.',
            unauthenticated: 'Sua sessão do Hub expirou. Entre novamente para continuar.',
            rejected: 'Entrega recusada pelo servidor. Confira o histórico e tente novamente.',
          }[result.status],
        });
      }
    } catch {
      show({
        tone: 'error',
        text: 'Resultado incerto. Verifique o histórico; repetir com os mesmos dados não duplica a entrega.',
      });
    } finally {
      setBusy(false);
      sendLatch.current.leave();
    }
  };

  const productTitle = (code: string) =>
    products.find((product) => product.sku === code)?.title ?? 'Benefício';

  return (
    <DeskPanel
      title="CONCEDER BENEFÍCIO"
      note="Entrega manual. Nenhuma compra é aprovada automaticamente."
    >
      <p className="pd-premium-intro">
        Depois de verificar o pagamento fora do sistema, escolha o benefício e registre a
        justificativa.
      </p>
      {!playerId ? (
        <p className="pd-empty">Escolha o jogador no passo 1.</p>
      ) : (
        <div className="pd-premium-form">
          <fieldset className="pd-premium-set" inert={busy} aria-disabled={busy}>
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="GAMEPASS" />
              </span>
              <select
                className="pd-input"
                value={sku}
                disabled={loading}
                onChange={(event) => {
                  reset();
                  setSku(event.target.value);
                }}
              >
                {products.map((product) => (
                  <option key={product.sku} value={product.sku}>
                    {product.title}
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
                max={selected?.maxQuantity ?? 1}
                step={1}
                value={quantity}
                readOnly={busy}
                onChange={(event) => {
                  reset();
                  setQuantity(Number(event.target.value));
                }}
              />
            </label>
            {selected ? (
              <p className="pd-premium-preview pd-wrap">
                <strong>Prévia:</strong> {quantity}× {selected.title} ·{' '}
                {durationText(selected, quantity)}. Destino: {who}.
              </p>
            ) : (
              <p className="pd-empty">Nenhum benefício automático configurado.</p>
            )}
            <label className="pd-field pd-premium-wide">
              <span className="pd-field-label">
                <PlateText text="MOTIVO" />
              </span>
              <span className="pd-hint">Motivo ou comprovante verificado pelo ADM</span>
              <textarea
                className="pd-input pd-textarea"
                value={reason}
                minLength={8}
                maxLength={400}
                rows={3}
                readOnly={busy}
                aria-describedby="premium-delivery-reason-hint"
                placeholder="Ex.: Pedido conferido externamente e autorizado pelo administrador."
                onChange={(event) => {
                  reset();
                  setReason(event.target.value);
                }}
              />
              <span id="premium-delivery-reason-hint" className="pd-hint">
                {reasonHint(reason, 8, 400)}
              </span>
            </label>
            <label className="pd-premium-check pd-premium-wide">
              <input
                ref={checkRef}
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              <span>
                <strong>Confirmo a identidade do jogador e esta entrega.</strong>
                <span className="pd-hint">
                  Verifiquei o benefício, a quantidade e o comprovante antes de autorizar.
                </span>
              </span>
            </label>
          </fieldset>
          {missing && !busy ? <p className="pd-hint">{missing}</p> : null}
          <div className="pd-adjust-actions">
            <button
              ref={buttonRef}
              type="button"
              className="pd-btn pd-btn-go"
              disabled={!valid || !confirmed}
              aria-disabled={busy}
              onClick={open}
            >
              <PlateText text={busy ? 'REGISTRANDO…' : 'CONFIRMAR ENTREGA'} />
            </button>
          </div>
          {status ? (
            <p className="pd-feedback" data-tone={status.tone}>
              {status.text}
            </p>
          ) : null}
        </div>
      )}
      {!playerId && status ? (
        <p className="pd-feedback" data-tone={status.tone}>
          {status.text}
        </p>
      ) : null}
      <div className="pd-premium-history">
        <h3 className="pd-premium-subtitle">
          <PlateText text="HISTÓRICO" />
        </h3>
        {historyState === 'idle' ? (
          <p className="pd-empty">Selecione o jogador para consultar as entregas.</p>
        ) : historyState === 'loading' ? (
          <p className="pd-empty">Consultando histórico…</p>
        ) : historyState === 'error' ? (
          <p className="pd-feedback" data-tone="error">
            Não foi possível carregar o histórico. Isso não significa que não existam entregas.
          </p>
        ) : history.length === 0 ? (
          <p className="pd-empty">Nenhuma entrega manual registrada para este jogador.</p>
        ) : (
          <ul className="pd-list">
            {history.map((entry) => (
              <li key={entry.id} className="pd-list-item">
                <strong className="pd-wrap">
                  {entry.quantity}× {productTitle(entry.sku)}
                </strong>
                <span className="pd-wrap">{entry.reason}</span>
                <span className="pd-list-note">{deskDate(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {confirm ? (
        <DeskConfirm
          title="CONFIRMAR ENTREGA"
          lines={[
            { term: 'Destinatário', value: who },
            { term: 'Benefício', value: confirm.title },
            { term: 'Quantidade', value: String(confirm.quantity) },
            { term: 'Duração', value: confirm.duration },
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
