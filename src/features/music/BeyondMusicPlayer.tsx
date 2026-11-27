import { useEffect, useRef, useState } from 'react';
import {
  createFmUnlock,
  FM_UNLOCK_EVENTS,
  type FmCommands,
  type FmLibrary,
  type FmPlayback,
  type FmSnapshot,
  fmInitial,
  fmStation,
  isFmControlGesture,
  isFmLibraryRecoveryRoute,
} from '../../console/fm/fmStation';
import { FM_ON_ANNOUNCE, fmVolumeAfter } from '../../console/fm/fmView';
import { BeyondFmPlaylistEngine } from './beyondFmPlaylistEngine';
import { BeyondFmMediaSession } from './beyondFmMediaSession';
import {
  BEYOND_FM_TRACKS,
  PUBLIC_FM_TRACK,
  hasHostedFmLibrary,
  importFmFiles,
  restoreFmLibrary,
  saveFmLibrary,
  saveFmTrackReplacement,
  validateFmReplacementFile,
  type BeyondFmTrackId,
} from './beyondFmLibrary';
import {
  BEYOND_MUSIC_STORAGE_KEY,
  applyMusicSliderValue,
  type BeyondMusicSettings,
} from './beyondMusicSettings';

// A regra mora na estação da FM (etapa 6); o export fica aqui para quem já importava daqui.
export { isFmLibraryRecoveryRoute };

/** O retrato antes de qualquer gesto: o que está salvo e o link de recuperação (nunca 'starting'). */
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

/** O aviso "a rádio ligou no primeiro toque" sai uma vez por carga (quem usa leitor de tela sabe como pausar). */
let unlockAnnounced = false;

function recoveryModeFromLocation(): boolean {
  return typeof window !== 'undefined' && isFmLibraryRecoveryRoute(window.location.search);
}

function trackDuration(id: BeyondFmTrackId | null): number {
  if (id === null) return 0;
  return (id === PUBLIC_FM_TRACK.id ? PUBLIC_FM_TRACK : BEYOND_FM_TRACKS.find((track) => track.id === id))?.duration ?? 0;
}

/**
 * O controlador da Beyond FM: o mesmo motor de sempre (playlist, MediaSession, ajustes salvos, ZIP, reparo de Alola),
 * montado em main.tsx depois do <App /> para a música sobreviver à troca de rota. Não desenha nada: publica o estado na
 * estação da FM e liga nela os comandos; a tela FM do MENU e a casca só leem. Nada toca antes de um gesto do jogador.
 */
export function BeyondMusicPlayer(): null {
  const [initial] = useState(readInitial);
  const [recoveryMode, setRecoveryMode] = useState(initial.recovery);
  const [settings, setSettings] = useState<BeyondMusicSettings>(() => ({
    enabled: initial.enabled,
    muted: initial.muted,
    volume: initial.volume,
  }));
  const [status, setStatus] = useState<FmPlayback>(initial.playback);
  const [progress, setProgress] = useState(0);
  const [library, setLibrary] = useState<FmLibrary>('loading');
  const [storageWarning, setStorageWarning] = useState(false);
  const [importError, setImportError] = useState('');
  const [singleReplacement, setSingleReplacement] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [replacementMessage, setReplacementMessage] = useState('');
  const [playbackIssue, setPlaybackIssue] = useState('');
  const [activeId, setActiveId] = useState<BeyondFmTrackId | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [duration, setDuration] = useState(0);
  const engineRef = useRef<BeyondFmPlaylistEngine | null>(null);
  const mediaSessionRef = useRef<BeyondFmMediaSession | null>(null);
  const settingsRef = useRef(settings);
  // o desbloqueio desistiu (a rádio ficou fora do ar): só um comando da FM tenta de novo
  const unlockGaveUpRef = useRef(false);
  // o relógio fino (120 ms) só com a tela FM montada e a página à vista; senão, 1 s
  const [fineClock, setFineClock] = useState(false);

  settingsRef.current = settings;

  useEffect(() => {
    const syncRecoveryRoute = () => setRecoveryMode(recoveryModeFromLocation());
    // The SPA changes history without reloading. popstate alone does not
    // report pushState/replaceState navigations, so App emits its route event.
    window.addEventListener('popstate', syncRecoveryRoute);
    window.addEventListener('pokemon-beyond:navigation', syncRecoveryRoute);
    syncRecoveryRoute();
    return () => {
      window.removeEventListener('popstate', syncRecoveryRoute);
      window.removeEventListener('pokemon-beyond:navigation', syncRecoveryRoute);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    let mediaSession: BeyondFmMediaSession | null = null;
    const engine = new BeyondFmPlaylistEngine(
      (id) => {
        if (mounted) {
          setActiveId(id);
          setProgress(0);
          setSeconds(0);
          setDuration(trackDuration(id));
        }
        mediaSession?.updateTrack(id);
      },
      (state) => {
        if (mounted) {
          setStatus(
            state === 'running'
              ? 'playing'
              : state === 'closed'
                ? 'unavailable'
                : settingsRef.current.enabled
                  ? 'waiting'
                  : 'paused',
          );
          setPlaybackIssue(engine.playbackIssue);
        }
        mediaSession?.updatePlayback(state === 'running');
      },
    );
    engineRef.current = engine;
    engine.setVolume(settingsRef.current.volume);
    engine.setMuted(settingsRef.current.muted);

    const requestPlayback = async () => {
      if (!settingsRef.current.enabled || !engine.hasTracks) return null;
      const state = await engine.start();
      if (mounted) {
        setStatus(state === 'running' ? 'playing' : state === 'closed' ? 'unavailable' : 'waiting');
        setPlaybackIssue(engine.playbackIssue);
      }
      return state;
    };

    const enablePlayback = () => {
      const next = { ...settingsRef.current, enabled: true };
      settingsRef.current = next;
      setSettings(next);
    };
    const requestSystemTrack = async (direction: 'previous' | 'next') => {
      if (!mounted || !engine.hasTracks) return;
      enablePlayback();
      const state = direction === 'next' ? await engine.next() : await engine.previous();
      if (mounted) {
        setStatus(state === 'running' ? 'playing' : state === 'closed' ? 'unavailable' : 'waiting');
        setPlaybackIssue(engine.playbackIssue);
      }
    };
    mediaSession = new BeyondFmMediaSession({
      play: () => {
        if (!mounted || !engine.hasTracks) return;
        enablePlayback();
        void requestPlayback();
      },
      pause: () => {
        if (!mounted) return;
        const next = { ...settingsRef.current, enabled: false };
        settingsRef.current = next;
        setSettings(next);
        engine.pause();
      },
      previous: () => {
        void requestSystemTrack('previous');
      },
      next: () => {
        void requestSystemTrack('next');
      },
      seekTo: (seconds) => {
        engine.seekTo(seconds);
        mediaSession?.updatePosition(engine.currentTime, engine.duration, true);
        if (mounted) {
          setSeconds(engine.currentTime);
          setProgress(engine.progress);
        }
      },
    });
    mediaSessionRef.current = mediaSession;

    // Instalar a biblioteca não toca: o som espera o primeiro gesto (nenhum `new Audio` antes dele).
    void hasHostedFmLibrary()
      .then(async (hosted) => {
        if (!mounted) return;
        if (hosted) {
          engine.installHosted();
          setLibrary('hosted');
          return;
        }
        const saved = await restoreFmLibrary();
        if (!mounted) return;
        if (saved.length === 4) {
          engine.install(saved);
          setLibrary('ready');
        } else {
          engine.installPublic();
          setLibrary('public');
        }
      })
      .catch(() => {
        if (!mounted) return;
        // The public station is still usable, but do not silently pretend
        // IndexedDB is healthy when we could not restore personal tracks.
        setStorageWarning(true);
        engine.installPublic();
        setLibrary('public');
      });

    // O primeiro gesto liga a rádio (Decisão 4), mas só com uma ativação que o navegador aceita (pointerup, click,
    // keyup + navigator.userActivation, como o desbloqueio dos sons da casca): pointerdown não é ativação no celular.
    // Um toque dá pointerup E click: createFmUnlock pede um só play() (o 2º chega com o pedido a caminho).
    const requestUnlock = createFmUnlock({
      ready: () =>
        !unlockGaveUpRef.current && settingsRef.current.enabled && engine.hasTracks && engine.state !== 'running',
      // LIGANDO antes de esperar o motor: com rede lenta, o ▶ da FM não chama start() de novo (M1)
      starting: () => {
        if (mounted) setStatus('starting');
      },
      start: requestPlayback,
      done: (state) => {
        // fora do ar: as próximas teclas não tentam de novo sozinhas (só o ▶ da FM)
        if (state === 'closed') unlockGaveUpRef.current = true;
        if (state === 'running' && !unlockAnnounced) {
          unlockAnnounced = true;
          fmStation.announce(FM_ON_ANNOUNCE);
        }
      },
      // o motor recusou (start rejeitado): sai do LIGANDO e volta a esperar o toque, nunca preso (C45)
      failed: () => {
        if (mounted) setStatus('waiting');
      },
    });
    const unlock = (event: Event) => {
      const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
      const keyboard = event instanceof KeyboardEvent;
      const target = event.target instanceof Element ? event.target : null;
      requestUnlock({
        type: event.type,
        key: keyboard ? event.key : '',
        repeat: keyboard && event.repeat,
        trusted: event.isTrusted,
        userActivation: activation?.isActive,
        // os controles da FM pedem o próprio play (alvo ou foco, o A da casca chega com o foco no controle)
        fromControl: isFmControlGesture(target, document.activeElement),
      });
    };
    for (const type of FM_UNLOCK_EVENTS) window.addEventListener(type, unlock, { passive: true });

    return () => {
      mounted = false;
      for (const type of FM_UNLOCK_EVENTS) window.removeEventListener(type, unlock);
      mediaSession?.destroy();
      mediaSessionRef.current = null;
      engineRef.current = null;
      engine.destroy();
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(BEYOND_MUSIC_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Private/hardened browsers may deny storage. Playback still works for the current visit.
    }

    const engine = engineRef.current;
    if (!engine) return;
    engine.setVolume(settings.volume);
    engine.setMuted(settings.muted);
  }, [settings]);

  // O relógio fino só serve a quem olha: a tela FM montada (a estação conta) e a página à vista.
  useEffect(() => {
    const update = () =>
      setFineClock(fmStation.watched() && document.visibilityState === 'visible');
    update();
    const off = fmStation.onWatch(update);
    document.addEventListener('visibilitychange', update);
    return () => {
      off();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  // A tick updates only while playing (120 ms with the FM screen in view, else 1 s); pause keeps the last position.
  useEffect(() => {
    const refreshProgress = () => {
      const engine = engineRef.current;
      setProgress(engine?.progress ?? 0);
      setSeconds(engine?.currentTime ?? 0);
      if (engine?.duration) setDuration(engine.duration);
    };
    refreshProgress();
    if (status !== 'playing') return;
    const intervalId = window.setInterval(refreshProgress, fineClock ? 120 : 1000);
    return () => window.clearInterval(intervalId);
  }, [status, fineClock]);

  // O MediaSession recebe a posição só quando a faixa ou o estado mudam (não a cada tique).
  // biome-ignore lint/correctness/useExhaustiveDependencies: a faixa e o estado são os gatilhos
  useEffect(() => {
    const engine = engineRef.current;
    if (engine) mediaSessionRef.current?.updatePosition(engine.currentTime, engine.duration);
  }, [activeId, status]);

  const togglePlayback = async () => {
    const engine = engineRef.current;
    if (!engine?.hasTracks) return;
    // LIGANDO: o primeiro pedido ainda está a caminho; um segundo start() o abortaria
    if (status === 'starting') return;
    // um comando da FM: o desbloqueio do primeiro toque pode tentar de novo depois
    unlockGaveUpRef.current = false;

    if (status === 'playing') {
      const next = { ...settings, enabled: false };
      settingsRef.current = next;
      setSettings(next);
      setStatus('paused');
      engine.pause();
      setProgress(engine.progress);
      return;
    }

    const next = { ...settings, enabled: true };
    settingsRef.current = next;
    setSettings(next);
    setPlaybackIssue('');
    setStatus('starting');
    const state = await engine.start();
    setPlaybackIssue(engine.playbackIssue);
    setStatus(state === 'running' ? 'playing' : state === 'closed' ? 'unavailable' : 'waiting');
  };

  const onImport = async (selected: File[]) => {
    if (!selected.length) return;
    setLibrary('importing');
    setImportError('');
    setPlaybackIssue('');
    try {
      const tracks = await importFmFiles(selected);
      let persisted = true;
      try {
        await saveFmLibrary(tracks);
      } catch {
        persisted = false;
      }
      setStorageWarning(!persisted);
      const engine = engineRef.current;
      if (!engine) return;
      engine.install(tracks);
      setActiveId(null);
      setProgress(0);
      setSeconds(0);
      setDuration(0);
      setLibrary('ready');
      const next = { ...settingsRef.current, enabled: true };
      settingsRef.current = next;
      setSettings(next);
      const playback = await engine.start();
      setStatus(playback === 'running' ? 'playing' : playback === 'closed' ? 'unavailable' : 'waiting');
      setPlaybackIssue(engine.playbackIssue);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Não foi possível importar as faixas.');
      setLibrary(engineRef.current?.isPublicStation ? 'public' : 'ready');
    }
  };

  const replaceAlola = async (selected: File | undefined) => {
    if (!selected) return;
    const engine = engineRef.current;
    if (!engine?.hasTracks || library !== 'ready' || singleReplacement === 'saving') return;
    setReplacementMessage('');
    setSingleReplacement('saving');
    try {
      const replacement = validateFmReplacementFile('alola', selected);
      // Commit a SINGLE IndexedDB record; do not clear the four-song library.
      await saveFmTrackReplacement(replacement);
      const result = await engine.replaceTrack(replacement);
      setSingleReplacement('saved');
      setReplacementMessage(
        result === 'closed'
          ? 'Alola foi salva. Toque na faixa para testar a reprodução.'
          : 'Alola substituída! As outras três músicas foram preservadas. Toque nela para testar.',
      );
      setPlaybackIssue(engine.playbackIssue);
      setStatus(result === 'running' ? 'playing' : result === 'closed' ? 'unavailable' : 'paused');
    } catch (error) {
      setSingleReplacement('failed');
      setReplacementMessage(error instanceof Error ? error.message : 'Não foi possível substituir a faixa.');
    }
  };

  const switchTrack = async (direction: 'next' | 'previous') => {
    const engine = engineRef.current;
    if (!engine?.hasTracks) return;
    const next = { ...settingsRef.current, enabled: true };
    settingsRef.current = next;
    setSettings(next);
    const state = direction === 'next' ? await engine.next() : await engine.previous();
    setStatus(state === 'running' ? 'playing' : state === 'closed' ? 'unavailable' : 'waiting');
    setPlaybackIssue(engine.playbackIssue);
    setProgress(engine.progress);
  };

  const selectTrack = (id: BeyondFmTrackId) => {
    const engine = engineRef.current;
    if (!engine?.hasTracks) return;
    const next = { ...settingsRef.current, enabled: true };
    settingsRef.current = next;
    setSettings(next);
    // como o ▶: a fala de erro anterior sai e a placa diz LIGANDO até o motor responder
    setPlaybackIssue('');
    setStatus('starting');
    void engine.select(id).then((state) => {
      setStatus(state === 'running' ? 'playing' : state === 'closed' ? 'unavailable' : 'waiting');
      setPlaybackIssue(engine.playbackIssue);
    });
  };

  // Os comandos da tela leem sempre a versão mais nova destas funções (o estado do render atual).
  const handlers: FmCommands = {
    toggle: () => void togglePlayback(),
    step: (direction) => void switchTrack(direction),
    select: selectTrack,
    volumeStep: (step) =>
      applyMusicSliderValue(String(Math.round(fmVolumeAfter(settingsRef.current.volume, step) * 100)), setSettings),
    toggleMute: () => setSettings((current) => ({ ...current, muted: !current.muted })),
    importFiles: (files) => void onImport(files),
    replaceAlola: (file) => void replaceAlola(file),
  };
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const commands: FmCommands = {
      toggle: () => handlersRef.current.toggle(),
      step: (direction) => handlersRef.current.step(direction),
      select: (id) => handlersRef.current.select(id),
      volumeStep: (step) => handlersRef.current.volumeStep(step),
      toggleMute: () => handlersRef.current.toggleMute(),
      importFiles: (files) => handlersRef.current.importFiles(files),
      replaceAlola: (file) => handlersRef.current.replaceAlola(file),
    };
    // Solta só estes comandos: um efeito velho (StrictMode, remontagem) nunca desliga o controlador mais novo.
    const release = fmStation.connect(commands);
    return () => release();
  }, []);

  // Publica o retrato a cada mudança (a estação só avisa quem lê quando o objeto muda).
  useEffect(() => {
    fmStation.publish({
      playback: status,
      library,
      activeId,
      seconds,
      duration,
      progress,
      enabled: settings.enabled,
      muted: settings.muted,
      volume: settings.volume,
      playbackIssue,
      storageWarning,
      importError,
      replacement: singleReplacement,
      replacementMessage,
      recovery: recoveryMode,
    });
  }, [
    status,
    library,
    activeId,
    seconds,
    duration,
    progress,
    settings,
    playbackIssue,
    storageWarning,
    importError,
    singleReplacement,
    replacementMessage,
    recoveryMode,
  ]);

  return null;
}
