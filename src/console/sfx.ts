import { soundSetting } from './consolePrefs';

// Sons do console: blips sintetizados com Web Audio (sem arquivos de áudio).
// Portados do protótipo (sem as músicas do Beyond FM). O contexto só nasce
// no primeiro play depois de um gesto (unlock) e só com o som ligado.

export type SfxName = 'cursor' | 'select' | 'back' | 'error' | 'start' | 'boot' | 'skin' | 'page';

type NoteOpts = { type?: OscillatorType; vol?: number };
type Note = readonly [midi: number, at: number, dur: number, opts?: NoteOpts];

const MASTER_GAIN = 0.22;

const SOUNDS: Record<SfxName, readonly Note[]> = {
  cursor: [[84, 0, 0.04, { vol: 0.25 }]],
  select: [
    [79, 0, 0.05, { vol: 0.3 }],
    [86, 0.05, 0.08, { vol: 0.3 }],
  ],
  back: [
    [76, 0, 0.05, { vol: 0.28 }],
    [69, 0.05, 0.08, { vol: 0.28 }],
  ],
  error: [[45, 0, 0.18, { type: 'sawtooth', vol: 0.25 }]],
  skin: [
    [72, 0.03, 0.06, { type: 'triangle', vol: 0.4 }],
    [79, 0.09, 0.09, { type: 'triangle', vol: 0.4 }],
  ],
  page: [
    [81, 0, 0.03, { vol: 0.2 }],
    [88, 0.03, 0.04, { vol: 0.2 }],
  ],
  // arpejo subindo e acorde sustentado
  start: [
    ...[72, 76, 79, 84, 88].map((m, i): Note => [m, i * 0.07, 0.12, { vol: 0.35 }]),
    ...[84, 88, 91].map((m): Note => [m, 0.38, 0.6, { type: 'triangle', vol: 0.28 }]),
    [48, 0.38, 0.6, { type: 'triangle', vol: 0.4 }],
  ],
  boot: [
    [83, 0, 0.12, { type: 'square', vol: 0.3 }],
    [95, 0.12, 0.5, { type: 'square', vol: 0.3 }],
  ],
};

/**
 * O áudio só destrava com uma ativação de verdade do usuário. Com a API `navigator.userActivation`, vale o
 * `isActive` (Escape e teclas de sistema não ativam); sem ela, só click, pointerup e keyup (menos Escape) —
 * nunca o pointerdown/keydown sozinhos.
 */
export function isAudioActivation(input: { type: string; key: string; userActivation: boolean | undefined }): boolean {
  if (input.userActivation !== undefined) return input.userActivation;
  if (input.type === 'keyup') return input.key !== 'Escape';
  return input.type === 'click' || input.type === 'pointerup';
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function createSfx(env: { AudioContextCtor: (new () => AudioContext) | undefined; soundOn: () => boolean }) {
  let unlocked = false;
  let ctx: AudioContext | null = null;
  let out: GainNode | null = null;

  function graph(): AudioContext | null {
    if (!ctx) {
      if (!env.AudioContextCtor) return null;
      try {
        ctx = new env.AudioContextCtor();
        out = ctx.createGain();
        out.gain.value = MASTER_GAIN;
        out.connect(ctx.destination);
      } catch {
        ctx = null;
        out = null;
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  return {
    unlock(): void {
      unlocked = true;
    },
    play(name: SfxName): void {
      if (!unlocked || !env.soundOn()) return;
      const notes = SOUNDS[name];
      if (!notes || notes.length === 0) return;
      const c = graph();
      if (!c || !out) return;
      try {
        for (const [midi, at, dur, opts] of notes) {
          const t = c.currentTime + at;
          const vol = opts?.vol ?? 0.5;
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = opts?.type ?? 'square';
          o.frequency.setValueAtTime(hz(midi), t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          o.connect(g);
          g.connect(out);
          o.start(t);
          o.stop(t + dur + 0.05);
        }
      } catch {
        // áudio nunca pode quebrar a interface
      }
    },
  };
}

type WebkitWindow = Window & { webkitAudioContext?: new () => AudioContext };

function resolveAudioContext(): (new () => AudioContext) | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
}

export const sfx = createSfx({
  get AudioContextCtor() {
    return resolveAudioContext();
  },
  soundOn: () => soundSetting.get(),
});
