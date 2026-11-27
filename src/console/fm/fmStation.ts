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

/**
 * O primeiro gesto que liga a rádio (Decisão 4): só eventos que o navegador aceita como ativação para tocar som
 * (`pointerdown` não é, no celular: o play() seria recusado). Os mesmos do desbloqueio dos sons da casca.
 */
export const FM_UNLOCK_EVENTS = ['pointerup', 'click', 'keyup'] as const;

/**
 * Vale como ativação? Só evento do jogador (`isTrusted`: um `el.click()` de script não conta), nunca tecla segurada
 * (`repeat`) e nunca Esc (é "sair": um Esc logo depois de um clique ainda tem a ativação do clique, B8). Com a API do
 * navegador, `navigator.userActivation.isActive` decide; sem ela, clique, pointerup e keyup.
 */
export function isFmUnlockGesture(input: {
  type: string;
  key: string;
  repeat: boolean;
  trusted: boolean;
  userActivation: boolean | undefined;
}): boolean {
  if (input.repeat || !input.trusted) return false;
  if (!(FM_UNLOCK_EVENTS as readonly string[]).includes(input.type)) return false;
  if (input.type === 'keyup' && input.key === 'Escape') return false;
  if (input.userActivation !== undefined) return input.userActivation;
  return true;
}

/** Um evento do desbloqueio, já lido: o gesto (`isFmUnlockGesture`) e se veio de um controle da FM. */
export type FmUnlockInput = Parameters<typeof isFmUnlockGesture>[0] & { fromControl: boolean };

/**
 * O desbloqueio do primeiro gesto (Decisão 4) sem DOM: um toque dispara pointerup E click (e o teclado, keyup), mas só
 * o primeiro pede o play() — os outros chegam com o pedido a caminho e saem. `ready` diz se ainda falta tocar (ligada,
 * com faixas, sem estar tocando, sem ter desistido); `starting` marca LIGANDO antes de esperar o motor (o ▶ da FM não
 * pede um segundo start(), M1); `done` recebe o estado final (o anúncio e a desistência ficam com quem chama);
 * `failed`, a recusa do motor (start rejeitado): quem chama sai do LIGANDO e volta a esperar o toque (C45).
 * Devolve se pediu o play().
 */
export function createFmUnlock<State>(deps: {
  ready(): boolean;
  starting(): void;
  start(): Promise<State>;
  done(state: State): void;
  failed(): void;
}): (input: FmUnlockInput) => boolean {
  let unlocking = false;
  return (input) => {
    if (!isFmUnlockGesture(input)) return false;
    // os controles da FM pedem o próprio play (alvo ou foco): o desbloqueio global não corre atrás com outro
    if (input.fromControl) return false;
    if (unlocking || !deps.ready()) return false;
    unlocking = true;
    deps.starting();
    void deps.start().then(
      (state) => {
        unlocking = false;
        deps.done(state);
      },
      () => {
        unlocking = false;
        deps.failed();
      },
    );
    return true;
  };
}

/**
 * Avisa todos os ouvintes; um que lança não cala os seguintes (C26): o primeiro erro sobe depois de todos ouvirem.
 */
function notifyAll<T extends unknown[]>(listeners: Iterable<(...args: T) => void>, ...args: T): void {
  let failure: { error: unknown } | null = null;
  for (const listener of [...listeners]) {
    try {
      listener(...args);
    } catch (error) {
      failure ??= { error };
    }
  }
  if (failure) throw failure.error;
}

/** Erro de um ouvinte que não pode subir para quem chamou: o `reportError` do navegador (ou o próximo tique). */
function reportListenerError(error: unknown): void {
  if (typeof globalThis.reportError === 'function') globalThis.reportError(error);
  else
    queueMicrotask(() => {
      throw error;
    });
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
  // quantas telas FM estão montadas (o relógio fino de 120 ms só com alguém olhando)
  let watchers = 0;
  const watchListeners = new Set<() => void>();
  const announceListeners = new Set<(text: string) => void>();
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
      notifyAll(listeners);
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    commands,
    /** A tela FM montou: o relógio da rádio fica fino. Devolve quem solta (uma vez só). */
    watch(): () => void {
      // um ouvinte quebrado não leva junto quem solta (a conta vazaria) nem a limpeza da tela: no montar e no soltar o
      // erro vai ao reportError do navegador, e o watch() sempre devolve quem solta
      const notifyWatch = () => {
        try {
          notifyAll(watchListeners);
        } catch (error) {
          reportListenerError(error);
        }
      };
      watchers += 1;
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        watchers -= 1;
        notifyWatch();
      };
      notifyWatch();
      return release;
    },
    watched: (): boolean => watchers > 0,
    onWatch(listener: () => void): () => void {
      watchListeners.add(listener);
      return () => {
        watchListeners.delete(listener);
      };
    },
    /** Um aviso curto para a região viva da casca (a rádio ligou no primeiro toque). */
    announce(text: string): void {
      notifyAll(announceListeners, text);
    },
    onAnnounce(listener: (text: string) => void): () => void {
      announceListeners.add(listener);
      return () => {
        announceListeners.delete(listener);
      };
    },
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
