import { useEffect, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type DeliveryPokemonForm,
  deliverSinglePokemon,
  readDeliveryPokemonForms,
} from '../../player-api/manualPremiumPokemonClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { slugLabel } from '../../professor/deskLabels';
import { reasonHint } from '../../professor/deskRules';
import { recipientName } from '../../professor/premium/premiumView';

type Feedback = { tone: 'success' | 'error'; text: string } | null;
type Draft = { formId: string; name: string; level: number; shiny: boolean; reason: string };

/** O nome da forma; só quando duas formas têm o mesmo nome entra a forma, em palavras (nunca o slug cru). */
function formName(form: DeliveryPokemonForm, forms: readonly DeliveryPokemonForm[]): string {
  const twins = forms.filter((entry) => entry.displayName === form.displayName).length;
  return twins > 1 ? `${form.displayName} · ${slugLabel(form.formSlug)}` : form.displayName;
}

export function AdminPremiumPokemonPanel({
  playerId,
  playerName,
}: {
  playerId: string | null;
  playerName?: string | undefined;
}) {
  const announce = useDeskAnnounce();
  const [forms, setForms] = useState<DeliveryPokemonForm[]>([]);
  const [formId, setFormId] = useState('');
  const [level, setLevel] = useState(5);
  const [shiny, setShiny] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Feedback>(null);
  const [confirm, setConfirm] = useState<Draft | null>(null);
  const requestId = useRef<string | null>(null);
  const sendLatch = useRef<ActionLatch | null>(null);
  const selected = forms.find((form) => form.formId === formId);
  const valid = Boolean(
    playerId &&
      selected &&
      Number.isSafeInteger(level) &&
      level >= 1 &&
      level <= 100 &&
      reason.trim().length >= 8 &&
      reason.trim().length <= 400,
  );
  const who = recipientName(playerName);

  useEffect(() => {
    let active = true;
    void readDeliveryPokemonForms()
      .then((catalog) => {
        if (active) {
          setForms(catalog);
          setFormId(catalog[0]?.formId ?? '');
        }
      })
      .catch(() => {
        if (active) setNotice({ tone: 'error', text: 'Catálogo de Pokémon indisponível agora.' });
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
    if (!playerId || !selected || !valid || !confirmed || busy) return;
    setConfirm({ formId: selected.formId, name: formName(selected, forms), level, shiny, reason });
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
      const outcome = await deliverSinglePokemon({
        requestId: id,
        playerId,
        formId: draft.formId,
        level: draft.level,
        shiny: draft.shiny,
        reason: draft.reason,
      });
      if (outcome.kind === 'APPLIED') {
        // como hoje, o mesmo ID fica guardado: repetir sem mudar nada não cria outro Pokémon
        setConfirmed(false);
        show({
          tone: 'success',
          text: outcome.replayed
            ? 'Esta concessão já foi registrada. Nenhum Pokémon a mais.'
            : 'Pokémon criado e registrado na auditoria.',
        });
      } else {
        show({
          tone: 'error',
          text: {
            UNAUTHORIZED: 'Sua sessão do Hub expirou.',
            FORBIDDEN: 'Esta entrega exige o dono autorizado.',
            UNAVAILABLE: 'Entrega de Pokémon ou esta forma indisponível agora. Nada foi criado.',
            REJECTED: 'Concessão recusada. Confira os registros antes de tentar novamente.',
          }[outcome.code],
        });
      }
    } catch {
      show({
        tone: 'error',
        text: 'Resultado não confirmado. Repetir os mesmos dados não cria um segundo Pokémon.',
      });
    } finally {
      setBusy(false);
      sendLatch.current.leave();
    }
  };

  return (
    <DeskPanel title="CONCEDER POKéMON" note="Um Pokémon por operação, registrado na auditoria.">
      <p className="pd-premium-intro">
        Escolha uma forma liberada na versão ativa do jogo e confirme a criação.{' '}
        <strong>Isto não entrega automaticamente um ovo ou um pacote comercial</strong>, nem
        modifica pagamentos.
      </p>
      {!playerId ? (
        <p className="pd-empty">Escolha o jogador no passo 1.</p>
      ) : (
        <div className="pd-premium-form">
          <fieldset className="pd-premium-set" inert={busy} aria-disabled={busy}>
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="ESPÉCIE" />
              </span>
              <select
                className="pd-input"
                value={formId}
                onChange={(event) => {
                  changed();
                  setFormId(event.target.value);
                }}
              >
                {forms.map((form) => (
                  <option key={form.formId} value={form.formId}>
                    {formName(form, forms)}
                  </option>
                ))}
              </select>
            </label>
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="NÍVEL" />
              </span>
              <input
                className="pd-input pd-num"
                type="number"
                min={1}
                max={100}
                step={1}
                value={level}
                readOnly={busy}
                onChange={(event) => {
                  changed();
                  setLevel(Number(event.target.value));
                }}
              />
            </label>
            <label className="pd-premium-check pd-premium-wide">
              <input
                type="checkbox"
                checked={shiny}
                onChange={(event) => {
                  changed();
                  setShiny(event.target.checked);
                }}
              />
              <span>Conceder Pokémon Shiny (decisão explícita do proprietário)</span>
            </label>
            {selected ? (
              <p className="pd-premium-preview pd-wrap pd-premium-wide">
                <strong>Prévia: {formName(selected, forms)}</strong> · Nível {level} ·{' '}
                {shiny ? 'Shiny' : 'Normal'} · Destino: {who}.
              </p>
            ) : (
              <p className="pd-empty pd-premium-wide">Nenhuma forma publicada disponível.</p>
            )}
            <label className="pd-field pd-premium-wide">
              <span className="pd-field-label">
                <PlateText text="MOTIVO" />
              </span>
              <span className="pd-hint">Justificativa administrativa</span>
              <textarea
                className="pd-input pd-textarea"
                rows={3}
                minLength={8}
                maxLength={400}
                value={reason}
                readOnly={busy}
                placeholder="Ex.: Pokémon avulso concedido após confirmação humana"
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
                Conferi o destinatário, espécie, nível e Shiny. Confirmo esta criação individual.
              </span>
            </label>
          </fieldset>
          {!valid && !busy ? (
            <p className="pd-hint">
              Selecione uma espécie, um nível válido e justifique em 8 a 400 caracteres.
            </p>
          ) : null}
          <div className="pd-adjust-actions">
            <button
              type="button"
              className="pd-btn pd-btn-go"
              aria-disabled={!valid || !confirmed || busy}
              onClick={open}
            >
              <PlateText text={busy ? 'CRIANDO…' : 'CONFIRMAR CRIAÇÃO'} />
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
          title="CRIAR POKéMON"
          lines={[
            { term: 'Destinatário', value: who },
            { term: 'Espécie', value: confirm.name },
            { term: 'Nível', value: String(confirm.level) },
            { term: 'Shiny', value: confirm.shiny ? 'Sim' : 'Não' },
          ]}
          reason={confirm.reason.trim()}
          yes="CRIAR"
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
