import { useSyncExternalStore } from 'react';
import type { BeyondFmTrackId } from '../../features/music/beyondFmLibrary';
import {
  BEYOND_MUSIC_STORAGE_KEY,
  DEFAULT_BEYOND_MUSIC_SETTINGS,
  sanitizeBeyondMusicSettings,
} from '../../features/music/beyondMusicSettings';

/**
 * Estação da Beyond FM: o controlador (BeyondMusicPlayer, montado em main.tsx) publica aqui o estado do motor e
 * registra os comandos; a tela FM e a casca só leem. Nada aqui toca áudio.
 */
export type FmPlayback = 'starting' | 'playing' | 'waiting' | 'paused' | 'unavailable';
export type FmLibrary = 'loading' | 'public' | 'importing' | 'ready' | 'hosted';
export type FmSnapshot = {
  playback: FmPlayback;
  library: FmLibrary;
  activeId: BeyondFmTrackId | null;
  seconds: number;
  duration: number;
  progress: number;
  enabled: boolean;
  muted: boolean;
  volume: number;
  playbackIssue: string;
  storageWarning: boolean;
  importError: string;
  replacement: 'idle' | 'saving' | 'saved' | 'failed';
  replacementMessage: string;
  recovery: boolean;
};
export type FmCommands = {
  toggle(): void;
  step(direction: 'next' | 'previous'): void;
  select(id: BeyondFmTrackId): void;
  volumeStep(step: 1 | -1): void;
  toggleMute(): void;
  importFiles(files: File[]): void;
  replaceAlola(file: File | undefined): void;
};

/** Um link de recuperação explícito mantém os controles técnicos fora do player público. */
export function isFmLibraryRecoveryRoute(search: string): boolean {
  return new URLSearchParams(search).get('fm-library') === 'recovery';
}

function parseSettings(stored: string | null) {
  if (!stored) return DEFAULT_BEYOND_MUSIC_SETTINGS;
  try {
    return sanitizeBeyondMusicSettings(JSON.parse(stored));
  } catch {
    return DEFAULT_BEYOND_MUSIC_SETTINGS;
  }
}

/** Estado antes de qualquer gesto: nunca 'starting' (o som espera o primeiro toque). */
export function fmInitial(search: string, stored: string | null): FmSnapshot {
  const settings = parseSettings(stored);
  return {
    playback: settings.enabled ? 'waiting' : 'paused',
    library: 'loading',
    activeId: null,
    seconds: 0,
    duration: 0,
    progress: 0,
    enabled: settings.enabled,
    muted: settings.muted,
    volume: settings.volume,
    playbackIssue: '',
    storageWarning: false,
    importError: '',
    replacement: 'idle',
    replacementMessage: '',
    recovery: isFmLibraryRecoveryRoute(search),
  };
}

const FM_CONTROL = '[data-fm-control]';

/** O gesto veio de um controle da FM (alvo ou foco)? Então o desbloqueio global não toca: o controle já pede. */
export function isFmControlGesture(target: Element | null, active: Element | null): boolean {
  return Boolean(target?.closest(FM_CONTROL) ?? active?.closest(FM_CONTROL));
}

function readInitial(): FmSnapshot {
  if (typeof window === 'undefined') return fmInitial('', null);
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(BEYOND_MUSIC_STORAGE_KEY);
  } catch {
    stored = null;
  }
  return fmInitial(window.location.search, stored);
}

export function createFmStation() {
  let snapshot = readInitial();
  let connected: FmCommands | null = null;
  const listeners = new Set<() => void>();
  const commands: FmCommands = {
    toggle: () => connected?.toggle(),
    step: (direction) => connected?.step(direction),
    select: (id) => connected?.select(id),
    volumeStep: (step) => connected?.volumeStep(step),
    toggleMute: () => connected?.toggleMute(),
    importFiles: (files) => connected?.importFiles(files),
    replaceAlola: (file) => connected?.replaceAlola(file),
  };
  return {
    get: (): FmSnapshot => snapshot,
    publish(next: FmSnapshot): void {
      if (next === snapshot) return;
      snapshot = next;
      for (const listener of [...listeners]) listener();
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    commands,
    /**
     * Liga os comandos do controlador. Devolve quem desliga: só desliga se ainda for o mesmo (um efeito velho do
     * StrictMode ou de uma remontagem nunca solta o controlador que conectou depois). `connect(null)` solta qualquer um.
     */
    connect(next: FmCommands | null): () => void {
      connected = next;
      return () => {
        if (connected === next) connected = null;
      };
    },
  };
}

export const fmStation = createFmStation();

export function useFmSnapshot(): FmSnapshot {
  return useSyncExternalStore(fmStation.subscribe, fmStation.get, fmStation.get);
}

/** Lê só um pedaço primitivo: a casca não redesenha a cada tique do relógio. */
export function useFmSelect<T extends string | number | boolean | null>(
  select: (s: FmSnapshot) => T,
): T {
  const read = () => select(fmStation.get());
  return useSyncExternalStore(fmStation.subscribe, read, read);
}
