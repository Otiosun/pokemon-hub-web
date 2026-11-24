import { useEffect, useRef, useState } from 'react';
import {
  CardFrameButton,
  focusCardFrameItem,
  TrainerCardFrame,
} from '../../console/screens/journey/TrainerCardFrame';
import type { JourneyProfilePreview } from './journeyProfilePreview';
import {
  emitZhouliaTrainerCard,
  type EmittedTrainerCard,
} from './trainerCardEmissionRuntime';
import { markTrainerCardEmitted } from './trainerCardEmissionState';
import './journey-trainer-card-zhoulia.css';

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

  // A ação pronta ganha o cursor: BAIXAR PNG quando o cartão chega, TENTAR NOVAMENTE quando a emissão falha; emitindo
  // de novo (depois do TENTAR), o cursor fica no fechar da moldura, nunca no vazio.
  useEffect(() => {
    const ready = result
      ? downloadRef.current
      : error
        ? retryRef.current
        : stageRef.current?.closest('dialog')?.querySelector<HTMLElement>('[data-console-back]');
    if (ready) focusCardFrameItem(ready);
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
  };

  return (
    <TrainerCardFrame
      label={`Trainer Card de ${originRegion}`}
      dialogClassName="journey-zhoulia-card-dialog"
      closeClassName="journey-zhoulia-card-close"
      onClose={onClose}
    >
      <div ref={stageRef} className="journey-zhoulia-card-stage" aria-live="polite">
        {!result && !error ? (
          <div className="journey-zhoulia-card-status">
            <strong>REGISTRO VALIDADO — LIGA DE ZHOULIA</strong>
            <span>Emitindo Trainer Card...</span>
          </div>
        ) : null}

        {error ? (
          <div className="journey-zhoulia-card-status is-error" role="alert">
            <strong>EMISSÃO INTERROMPIDA</strong>
            <span>{error}</span>
            <CardFrameButton
              ref={retryRef}
              data-cursor=""
              data-card-action=""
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
            onPress={download}
          >
            BAIXAR PNG
          </CardFrameButton>
          <CardFrameButton
            className="journey-zhoulia-card-dismiss"
            data-cursor=""
            data-lcd-title="FECHAR"
            data-lcd="Fecha o Trainer Card e volta à Jornada."
            onPress={onClose}
          >
            FECHAR
          </CardFrameButton>
        </div>
      ) : null}
    </TrainerCardFrame>
  );
}
