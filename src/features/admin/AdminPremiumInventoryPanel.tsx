import { useEffect, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type DeliveryInventoryItem,
  deliverPublishedInventoryItem,
  readDeliveryInventoryCatalog,
} from '../../player-api/manualPremiumInventoryClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { reasonHint } from '../../professor/deskRules';
import { recipientName } from '../../professor/premium/premiumView';

type Feedback = { tone: 'success' | 'error'; text: string } | null;
type Draft = { itemId: string; name: string; quantity: number; reason: string };

export function AdminPremiumInventoryPanel({
  playerId,
  playerName,
}: {
  playerId: string | null;
  playerName?: string | undefined;
}) {
  const announce = useDeskAnnounce();
  const [items, setItems] = useState<DeliveryInventoryItem[]>([]);
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Feedback>(null);
  const [confirm, setConfirm] = useState<Draft | null>(null);
  const requestId = useRef<string | null>(null);
  const sendLatch = useRef<ActionLatch | null>(null);
  const item = items.find((entry) => entry.itemId === itemId);
  const valid = Boolean(
    playerId &&
      item &&
      Number.isSafeInteger(quantity) &&
      quantity >= 1 &&
      quantity <= 1000 &&
      reason.trim().length >= 8 &&
      reason.trim().length <= 400,
  );
  const who = recipientName(playerName);

  useEffect(() => {
    let active = true;
    void readDeliveryInventoryCatalog()
      .then((catalog) => {
        if (active) {
          setItems(catalog);
          setItemId(catalog[0]?.itemId ?? '');
        }
      })
      .catch(() => {
        if (active) setNotice({ tone: 'error', text: 'Catálogo de itens indisponível agora.' });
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
    if (!playerId || !item || !valid || !confirmed || busy) return;
    setConfirm({ itemId: item.itemId, name: item.displayName, quantity, reason });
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
    requestId.current ??= crypto.randomUUID();
    const id = requestId.current;
    try {
      const outcome = await deliverPublishedInventoryItem({
        requestId: id,
        playerId,
        itemId: draft.itemId,
        quantity: draft.quantity,
        reason: draft.reason,
      });
      if (outcome.kind === 'APPLIED') {
        // como hoje, o mesmo ID fica guardado: repetir sem mudar nada não entrega duas vezes
        setConfirmed(false);
        show({
          tone: 'success',
          text: outcome.replayed
            ? 'Entrega já registrada. Nada duplicado.'
            : 'Item adicionado ao inventário e registrado na auditoria.',
        });
      } else {
        show({
          tone: 'error',
          text: {
            UNAUTHORIZED: 'Sua sessão expirou. Entre novamente para continuar.',
            FORBIDDEN: 'Apenas o dono autorizado pode entregar.',
            UNAVAILABLE: 'Entregas de itens indisponíveis agora. Nada foi confirmado.',
            REJECTED:
              'Entrega recusada pelo servidor. Confira os registros antes de tentar novamente.',
          }[outcome.code],
        });
      }
    } catch {
      show({
        tone: 'error',
        text: 'Resultado não confirmado. Repetir os mesmos dados não duplica a entrega.',
      });
    } finally {
      setBusy(false);
      sendLatch.current.leave();
    }
  };

  return (
    <DeskPanel title="ADICIONAR ITENS" note="Entrega avulsa de itens que já existem no jogo.">
      <p className="pd-premium-intro">
        <strong>Não equivale a entregar um pacote comercial inteiro</strong>: os componentes de cada
        pack precisam ser conferidos.
      </p>
      {!playerId ? (
        <p className="pd-empty">Escolha o jogador no passo 1.</p>
      ) : (
        <div className="pd-premium-form">
          <fieldset className="pd-premium-set" inert={busy} aria-disabled={busy}>
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="ITEM" />
              </span>
              <select
                className="pd-input"
                value={itemId}
                onChange={(event) => {
                  changed();
                  setItemId(event.target.value);
                }}
              >
                {items.map((entry) => (
                  <option key={entry.itemId} value={entry.itemId}>
                    {entry.displayName}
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
                max={1000}
                step={1}
                value={quantity}
                readOnly={busy}
                onChange={(event) => {
                  changed();
                  setQuantity(Number(event.target.value));
                }}
              />
            </label>
            {item ? (
              <p className="pd-premium-preview pd-wrap">
                <strong>Prévia:</strong> +{quantity} {item.displayName} no inventário de {who}.
              </p>
            ) : (
              <p className="pd-empty">Nenhum item publicado disponível para concessão.</p>
            )}
            <label className="pd-field pd-premium-wide">
              <span className="pd-field-label">
                <PlateText text="MOTIVO" />
              </span>
              <span className="pd-hint">Motivo ou referência do atendimento</span>
              <textarea
                className="pd-input pd-textarea"
                rows={3}
                minLength={8}
                maxLength={400}
                value={reason}
                readOnly={busy}
                placeholder="Ex.: Pacote recebido externamente, item 1 de 3"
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
                Conferi o treinador, o item e a quantidade. Autorizo esta entrega individual.
              </span>
            </label>
          </fieldset>
          {!valid && !busy ? (
            <p className="pd-hint">
              Falta informar um motivo válido (8 a 400 caracteres), selecionar um item e conferir a
              quantidade.
            </p>
          ) : null}
          <div className="pd-adjust-actions">
            <button
              type="button"
              className="pd-btn pd-btn-go"
              aria-disabled={!valid || !confirmed || busy}
              onClick={open}
            >
              <PlateText text={busy ? 'APLICANDO…' : 'ENTREGAR ITENS'} />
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
          title="ENTREGAR ITENS"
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
