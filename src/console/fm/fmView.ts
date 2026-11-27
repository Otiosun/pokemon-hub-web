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

/** O verbo do A na linha VOLUME: no nível 13 ele não aumenta mais. */
export function fmVolumeVerb(level: number): 'aumentar' | 'no máximo' {
  return level >= MAX_LEVEL ? 'no máximo' : 'aumentar';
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

/** O aviso único da região viva da casca quando o primeiro toque liga a rádio (Decisão 4). */
export const FM_ON_ANNOUNCE = 'Rádio ligada. Para pausar: MENU › FM.';

/** O LCD com a rádio fora do ar (o ▶ tenta de novo). */
export const FM_OFF_AIR_LCD = 'A rádio está fora do ar. A tenta de novo.';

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

/**
 * Os textos do motor que mandam verificar a conexão: o motor diz isso para qualquer recusa da rádio (também
 * `NotSupportedError`). Com o navegador em rede, o Rotom não culpa a conexão.
 */
const CONNECTION_LINES = new Set([
  'Não foi possível carregar a rádio pública. Verifique sua conexão.',
  'Rádio pública indisponível no momento. Verifique a conexão e tente novamente.',
  'Não foi possível carregar a música do servidor. Verifique sua conexão e tente novamente.',
]);
export const FM_ONLINE_FAIL_LINE = 'Bzzt! A rádio não tocou agora. Tente ▶ de novo daqui a pouco.';

/**
 * Todo texto do motor que a FM reconhece (o mapa e os de conexão): um teste confere que cada um ainda existe no motor
 * (C29) — se o motor mudar a frase, a tradução deixaria de valer calada.
 */
export const FM_ENGINE_TEXTS: readonly string[] = [...Object.keys(ENGINE_LINES), ...CONNECTION_LINES];

/** `online`: o navegador diz que tem rede (`navigator.onLine`); sem a informação, vale `true`. */
export function fmEngineLine(issue: string, { online = true }: { online?: boolean } = {}): string {
  if (CONNECTION_LINES.has(issue)) return online ? FM_ONLINE_FAIL_LINE : issue;
  return ENGINE_LINES[issue] ?? issue;
}

/** A fala do Rotom (fonte única): o texto do motor (em fala de jogo), ou a espera pelo toque. */
export function fmRotomLine(
  s: FmSnapshot,
  { online = true }: { online?: boolean } = {},
): string | null {
  if (s.playbackIssue) return fmEngineLine(s.playbackIssue, { online });
  if (s.playback === 'waiting') return FM_WAIT_LINE;
  return null;
}

/**
 * O que a região de status anuncia — a única da tela: a fala do Rotom não anuncia (`announce={false}`), então o erro
 * do motor (em fala de jogo) e a sintonia vêm primeiro; depois a importação, a troca e o estado.
 */
export function fmAnnouncement(
  s: FmSnapshot,
  { tuning = false, online = true }: { tuning?: boolean; online?: boolean } = {},
): string {
  if (s.playbackIssue) return fmEngineLine(s.playbackIssue, { online });
  if (tuning) return FM_TUNING_LINE;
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
  // fora do ar, o LCD não promete uma faixa que não toca
  if (s.playback === 'unavailable') return { title: 'BEYOND FM', text: FM_OFF_AIR_LCD };
  const track = trackById(s.activeId);
  return {
    title: 'BEYOND FM',
    text: track ? `${track.title} · ${track.artist}` : 'A rádio do Beyond enquanto você explora.',
  };
}

/**
 * O aviso de sintonia (▶ com a biblioteca carregando) vale enquanto a biblioteca está no mesmo passo em que ▶ foi
 * apertado (`from`): carregou, ou pulou direto de `loading` para `importing`, e o aviso sai (C30).
 */
export function fmTuningOn(from: FmLibrary | null, library: FmLibrary): boolean {
  return from !== null && from === library && (library === 'loading' || library === 'importing');
}

/**
 * O passo guardado do aviso de sintonia depois que a biblioteca muda: saiu de carregar (pronta, pública, hospedada), ele
 * é esquecido — uma importação depois não traz o aviso de volta sem um ▶ novo (fix 1 do C30).
 */
export function fmTuningKeep(from: FmLibrary | null, library: FmLibrary): FmLibrary | null {
  return library === 'loading' || library === 'importing' ? from : null;
}

export function fmHints(hintA: string | null, adjust: boolean): ReactNode {
  // a linha de ajuste diz o que o A dela faz (o VOLUME: "aumentar"); sem verbo, "trocar" como nas Opções
  if (adjust)
    return consoleHints(['◀ ▶', 'mudar'], ['A', hintA ?? 'trocar', 'touch'], ['B', 'voltar']);
  return consoleHints(['✚', 'escolher'], ['A', hintA ?? 'tocar'], ['B', 'voltar']);
}
