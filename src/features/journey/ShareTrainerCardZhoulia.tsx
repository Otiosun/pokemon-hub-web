import { useEffect, useRef, useState } from 'react';
import {
  CardFrameButton,
  focusCardFrameItem,
  TrainerCardFrame,
  useCardFrameClose,
} from '../../console/screens/journey/TrainerCardFrame';
import { trainerCardFacts } from '../../console/screens/journey/trainerCardFacts';
import { sfx } from '../../console/sfx';
import type { JourneyProfilePreview } from './journeyProfilePreview';
import { type EmittedTrainerCard, emitZhouliaTrainerCard } from './trainerCardEmissionRuntime';
import { markTrainerCardEmitted } from './trainerCardEmissionState';
import '../../console/screens/journey/trainer-card-art.css';

/** O FECHAR das ações: fecha pela moldura (uma vez só, junto do × e do B, code-r1 M6). */
function DismissButton() {
  const close = useCardFrameClose();
  return (
    <CardFrameButton
      className="journey-zhoulia-card-dismiss"
      data-cursor=""
      data-lcd-title="FECHAR"
      data-lcd="Fecha o Trainer Card e volta à Jornada."
      onPress={close}
    >
      FECHAR
    </CardFrameButton>
  );
}

export function ShareTrainerCardZhoulia({
  profile,
  avatarUrl,
  onClose,
}: {
  profile: JourneyProfilePreview;
  avatarUrl: string | null;
  onClose: () => void;
}) {
  const [result, setResult] = useState<EmittedTrainerCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const originRegion = profile.originRegion ?? 'Zhoulia';
  const trainerId = profile.trainerId?.trim() || null;

  const downloadRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // "▶ PNG SALVO" por 2 s depois do BAIXAR (G5)
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(0), 2000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  // A ação pronta ganha o cursor: BAIXAR PNG quando o cartão chega, TENTAR NOVAMENTE quando a emissão falha — mas só
  // se o cursor ainda está no × de quando o cartão abriu (ou perdido): quem já andou com ele não é puxado (G5).
  // Emitindo de novo (depois do TENTAR), o cursor fica no fechar da moldura, nunca no vazio.
  useEffect(() => {
    const dialog = stageRef.current?.closest('dialog');
    const close = dialog?.querySelector<HTMLElement>('.journey-zhoulia-card-close') ?? null;
    const active = document.activeElement;
    const free =
      !active || active === document.body || active === close || !dialog?.contains(active);
    const ready = result ? downloadRef.current : error ? retryRef.current : close;
    if (ready && (free || !result)) focusCardFrameItem(ready);
  }, [result, error]);

  useEffect(() => {
    let cancelled = false;
    let generatedUrl: string | null = null;
    const attempt = retryKey + 1;

    setResult(null);
    setError(null);

    if (!trainerId) {
      setError('O registro ainda não possui um Trainer ID válido para emissão.');
      return () => undefined;
    }

    if (!avatarUrl) {
      setError('Adicione uma foto de treinador antes de emitir o card.');
      return () => undefined;
    }

    void emitZhouliaTrainerCard({ profile, avatarUrl })
      .then((next) => {
        generatedUrl = next.pngUrl;
        if (cancelled) {
          URL.revokeObjectURL(next.pngUrl);
          return;
        }
        setResult(next);
        markTrainerCardEmitted(trainerId);
      })
      .catch((cause) => {
        console.error(`Zhoulia Trainer Card emission attempt ${attempt} failed`, cause);
        if (!cancelled) setError('Não foi possível emitir o Trainer Card. Tente novamente.');
      });

    return () => {
      cancelled = true;
      if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    };
  }, [avatarUrl, profile, retryKey, trainerId]);

  const download = () => {
    if (!result) return;
    const anchor = document.createElement('a');
    anchor.href = result.pngUrl;
    anchor.download = result.downloadName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    sfx.play('select');
    setSaved((n) => n + 1);
  };

  // a linha única do leitor de tela da moldura (G5): sem região viva no palco nem alerta junto
  const status = result
    ? saved
      ? 'PNG salvo.'
      : 'Trainer Card emitido.'
    : error
      ? `Emissão interrompida. ${error}`
      : 'Emitindo Trainer Card…';

  return (
    <TrainerCardFrame
      label={`Trainer Card de ${originRegion}`}
      dialogClassName="journey-zhoulia-card-dialog"
      closeClassName="journey-zhoulia-card-close"
      onClose={onClose}
      facts={trainerCardFacts(profile)}
      status={status}
    >
      <div ref={stageRef} className="journey-zhoulia-card-stage">
        {!result && !error ? (
          <div className="journey-zhoulia-card-status">
            {/* a Poké Bola girando enquanto emite (parada no movimento reduzido) */}
            <span className="journey-zhoulia-card-ball" aria-hidden="true">
              <i />
            </span>
            <strong>REGISTRO VALIDADO — LIGA DE ZHOULIA</strong>
            <span>Emitindo Trainer Card...</span>
          </div>
        ) : null}

        {error ? (
          <div className="journey-zhoulia-card-status is-error">
            <strong>EMISSÃO INTERROMPIDA</strong>
            <span>{error}</span>
            <CardFrameButton
              ref={retryRef}
              data-cursor=""
              data-card-action=""
              data-card-retry=""
              data-lcd-title="TENTAR NOVAMENTE"
              data-lcd="Emite o Trainer Card de novo."
              onPress={() => setRetryKey((value) => value + 1)}
            >
              TENTAR NOVAMENTE
            </CardFrameButton>
          </div>
        ) : null}

        {result ? (
          <img
            className="journey-zhoulia-card-png"
            src={result.pngUrl}
            alt={`Trainer Card de ${profile.trainerName}`}
            width="1448"
            height="1086"
            draggable={false}
          />
        ) : null}
      </div>

      {result ? (
        <div className="journey-zhoulia-card-actions" data-cursor-cols="2">
          <CardFrameButton
            ref={downloadRef}
            className="journey-zhoulia-card-download"
            data-cursor=""
            data-card-action=""
            data-lcd-title="BAIXAR PNG"
            data-lcd="Salva o Trainer Card como imagem."
            // o nome segue o texto à vista (WCAG 2.5.3): "▶ PNG SALVO" é "PNG salvo, baixar de novo"
            aria-label={saved ? 'PNG salvo, baixar de novo' : 'Baixar PNG'}
            onPress={download}
          >
            {saved ? '▶ PNG SALVO' : 'BAIXAR PNG'}
          </CardFrameButton>
          <DismissButton />
        </div>
      ) : null}
    </TrainerCardFrame>
  );
}
