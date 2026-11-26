import type { ReactNode } from 'react';
import {
  BEYOND_FM_TRACKS,
  type BeyondFmTrack,
  type BeyondFmTrackId,
  PUBLIC_FM_TRACK,
} from '../../features/music/beyondFmLibrary';
import { consoleHints } from '../consoleHints';
import type { FmLibrary, FmSnapshot } from './fmStation';

/** Regras puras da tela FM: o que mostrar a partir de um retrato da estação. */
const PUBLIC_TRACKS: readonly BeyondFmTrack[] = [PUBLIC_FM_TRACK];
const ALL_TRACKS: readonly BeyondFmTrack[] = [...BEYOND_FM_TRACKS, PUBLIC_FM_TRACK];

export function fmTracks(library: FmLibrary): readonly BeyondFmTrack[] {
  return library === 'public' ? PUBLIC_TRACKS : ALL_TRACKS;
}

export function fmCanSkip(library: FmLibrary): boolean {
  return library === 'ready' || library === 'hosted';
}

function trackById(id: BeyondFmTrackId | null): BeyondFmTrack | undefined {
  return id === null ? undefined : ALL_TRACKS.find((track) => track.id === id);
}

export function fmClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const rest = whole % 60;
  return `${Math.floor(whole / 60)}:${rest < 10 ? '0' : ''}${rest}`;
}

export type FmRow = {
  id: BeyondFmTrackId;
  number: string;
  title: string;
  artist: string;
  time: string;
  current: boolean;
  playing: boolean;
  hintA: 'tocar' | 'pausar';
};

export function fmRows(s: FmSnapshot): FmRow[] {
  return fmTracks(s.library).map((track, index) => {
    const current = track.id === s.activeId;
    const playing = current && s.playback === 'playing';
    return {
      id: track.id,
      number: String(index + 1),
      title: track.title,
      artist: track.artist,
      time: fmClock(track.duration),
      current,
      playing,
      hintA: playing ? 'pausar' : 'tocar',
    };
  });
}

export function fmPlate(
  s: FmSnapshot,
): 'NO AR' | 'PAUSADO' | 'LIGANDO' | 'CARREGANDO' | 'TOQUE PARA OUVIR' | 'INDISPONÍVEL' {
  if (s.library === 'loading' || s.library === 'importing') return 'CARREGANDO';
  if (s.playback === 'playing') return 'NO AR';
  if (s.playback === 'waiting') return 'TOQUE PARA OUVIR';
  if (s.playback === 'starting') return 'LIGANDO';
  if (s.playback === 'unavailable') return 'INDISPONÍVEL';
  return 'PAUSADO';
}

const MAX_LEVEL = 13;

/** Volume em 14 níveis (0–65 de 5 em 5). */
export function fmLevel(volume: number): number {
  if (!Number.isFinite(volume)) return 0;
  return Math.min(MAX_LEVEL, Math.max(0, Math.round((volume * 100) / 5)));
}

export function fmVolumeAfter(volume: number, step: 1 | -1): number {
  const level = Math.min(MAX_LEVEL, Math.max(0, fmLevel(volume) + step));
  return (level * 5) / 100;
}

export function fmGreen(s: FmSnapshot): string | null {
  if (s.playback !== 'playing') return null;
  const track = trackById(s.activeId);
  return track ? `♪ ${track.title}` : null;
}

export const FM_WAIT_LINE = 'Toque em ▶ para ouvir. O navegador pede um toque antes do som.';

/** Quando a faixa não toca por um motivo que a tela não mostra (o motor fala de um "diagnóstico abaixo"). */
export const FM_TRACK_FAIL_LINE = 'Não consegui tocar esta faixa. Tente ▶ de novo ou outra faixa.';
/** ▶ (ou uma faixa) apertado enquanto a biblioteca ainda carrega. */
export const FM_TUNING_LINE = 'Bzzt! Ainda estou sintonizando a rádio. Tente ▶ de novo já já.';

/**
 * Textos do motor que apontam para a tela antiga (o botão "Play", o diagnóstico, o SUBSTITUIR POR MP3) viram fala do
 * Rotom (ruling do controlador, etapa 6; o motor fica intocado). Os outros textos do motor passam como vieram.
 */
const ENGINE_LINES: Readonly<Record<string, string>> = {
  'O navegador bloqueou o som automático. Clique em Play novamente.':
    'O navegador segurou o som. Toque em ▶ de novo para ouvir.',
  'O navegador recusou o áudio nas duas formas de reprodução. Consulte o diagnóstico abaixo.':
    FM_TRACK_FAIL_LINE,
  'A reprodução falhou. Consulte o diagnóstico abaixo.': FM_TRACK_FAIL_LINE,
  'O navegador recusou esta faixa M4A. Use SUBSTITUIR POR MP3 e importe o pacote MP3 compatível.':
    'Este navegador não toca a faixa em M4A. Abra o link de recuperação e importe o pacote em MP3.',
};

export function fmEngineLine(issue: string): string {
  return ENGINE_LINES[issue] ?? issue;
}

/** A fala do Rotom (fonte única): o texto do motor (em fala de jogo), ou a espera pelo toque. */
export function fmRotomLine(s: FmSnapshot): string | null {
  if (s.playbackIssue) return fmEngineLine(s.playbackIssue);
  if (s.playback === 'waiting') return FM_WAIT_LINE;
  return null;
}

/** O que a região de status anuncia; nunca repete a fala do Rotom. */
export function fmAnnouncement(s: FmSnapshot): string {
  if (s.importError) return s.importError;
  if (s.replacementMessage) return s.replacementMessage;
  if (s.library === 'loading' || s.library === 'importing') return 'Carregando a rádio.';
  if (s.playback === 'playing') {
    const track = trackById(s.activeId);
    return track ? `Tocando ${track.title}, de ${track.artist}.` : 'Carregando a rádio.';
  }
  if (s.playback === 'waiting') return 'Toque em tocar para ouvir.';
  if (s.playback === 'starting') return 'Carregando a rádio.';
  if (s.playback === 'unavailable') return 'Rádio indisponível.';
  return 'Música pausada.';
}

export function fmLcd(s: FmSnapshot): { title: 'BEYOND FM'; text: string } {
  const track = trackById(s.activeId);
  return {
    title: 'BEYOND FM',
    text: track ? `${track.title} · ${track.artist}` : 'A rádio do Beyond enquanto você explora.',
  };
}

export function fmHints(hintA: string | null, adjust: boolean): ReactNode {
  // a linha de ajuste diz o que o A dela faz (o VOLUME: "aumentar"); sem verbo, "trocar" como nas Opções
  if (adjust)
    return consoleHints(['◀ ▶', 'mudar'], ['B', 'voltar'], ['A', hintA ?? 'trocar', 'touch']);
  return consoleHints(['✚', 'escolher'], ['A', hintA ?? 'tocar'], ['B', 'voltar']);
}
