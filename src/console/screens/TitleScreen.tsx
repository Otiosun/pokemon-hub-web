import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { safeStorage } from '../consolePrefs';
import { prefersReducedMotion } from '../reducedMotion';
import { sfx } from '../sfx';
import {
  isTitlePending,
  markTitleSeen,
  TITLE_ART,
  TITLE_ART_SRCSET,
  type TitlePhase,
  titleBootPress,
  titleSteps,
} from '../titleBoot';
import './title.css';

// Tela-título portada do protótipo (referencias/prototipo-pokemon-beyond-hub).
// Arte de abertura (titulo.webp) por SILPHWAVE, usada com permissão.
// Os efeitos (estrelas, anéis, janelas, vaga-lumes, varal de luzes, vento) são desenhados por cima da arte.

// A arte principal: 1024px (1x) e a original de 1472px (2x), as duas em /assets/console/titulo*.webp.
const ART = TITLE_ART;

type Fx = { cls: 'star' | 'ring' | 'win' | 'fly'; style: CSSProperties };

/** Sorteio com semente fixa: a mesma noite a cada carga e render puro. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return (a: number, b: number) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return a + unit * (b - a);
  };
}

// Os pontos que brilham na arte, em % do quadrado (medidos no protótipo).
const RINGS = [
  [43.9, 50.4],
  [49.7, 38.9],
  [47.2, 71.5],
  [54, 71.3],
  [34.7, 61.3],
  [53.7, 67.8],
] as const;
const WINDOWS = [
  [83, 41.5],
  [95.3, 41.5],
  [83, 42.4],
  [95, 42.4],
  [97.6, 44.7],
  [65, 46],
  [96.8, 48.5],
  [81.4, 52.2],
  [85.8, 52.2],
  [87.9, 53.6],
  [88.6, 63.1],
] as const;
const BULB_COLORS = ['#ffcf8a', '#ff9d7a', '#ffd9a8', '#ffb38a'];

const pct = (n: number) => `${n.toFixed(2)}%`;
const sec = (n: number) => `${n.toFixed(2)}s`;
// Os efeitos ambientes usam só estes tempos (os vaga-lumes, o mais longo); o atraso desencontra.
const TEMPOS = [2.4, 3.2, 4.8] as const;
const tempo = (i: number) => sec(TEMPOS[i % TEMPOS.length] ?? 3.2);

function buildFx(): Fx[] {
  const r = seeded(2026);
  const fx: Fx[] = [];
  for (let i = 0; i < 34; i++) {
    fx.push({
      cls: 'star',
      style: {
        left: pct(r(22, 99)),
        top: pct(r(2, 30)),
        '--s': pct(r(0.6, 1.6)),
        '--d': tempo(i),
        animationDelay: `-${sec(r(0, 3))}`,
      } as CSSProperties,
    });
  }
  RINGS.forEach(([x, y], i) => {
    fx.push({
      cls: 'ring',
      style: { left: `${x}%`, top: `${y}%`, animationDelay: `-${sec(i * 0.45)}` },
    });
  });
  WINDOWS.forEach(([x, y], i) => {
    fx.push({
      cls: 'win',
      style: {
        left: `${x}%`,
        top: `${y}%`,
        '--d': tempo(i + 1),
        animationDelay: `-${sec(r(0, 3))}`,
      } as CSSProperties,
    });
  });
  for (let i = 0; i < 16; i++) {
    fx.push({
      cls: 'fly',
      style: {
        left: pct(r(18, 98)),
        top: pct(r(64, 94)),
        '--d': '8s',
        animationDelay: `-${sec(r(0, 8))}`,
      } as CSSProperties,
    });
  }
  return fx;
}

/** Lâmpadas sobre os dois fios (as mesmas curvas do SVG, em % da arte). */
function buildBulbs(): CSSProperties[] {
  const r = seeded(151);
  const q = (p0: number, p1: number, p2: number, t: number) =>
    (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t * t * p2;
  const pts: [number, number][] = [];
  for (let k = 0; k <= 9; k++) pts.push([q(-2, 22, 46, k / 9), q(15, 31, 17, k / 9)]);
  for (let k = 1; k <= 9; k++) pts.push([q(46, 70, 102, k / 9), q(17, 3, 21, k / 9)]);
  for (let k = 1; k <= 6; k++) pts.push([q(76, 86, 96, k / 6), q(18, 46, 54, k / 6)]);
  for (let k = 1; k <= 4; k++) pts.push([q(96, 106, 102, k / 4), q(54, 62, 82, k / 4)]);
  return pts
    .filter(([x]) => x > 0.5 && x < 99.5)
    .map(
      ([x, y], i) =>
        ({
          left: pct(x),
          top: pct(y),
          '--c': BULB_COLORS[i % BULB_COLORS.length],
          '--d': tempo(i + 2),
          animationDelay: `-${sec(r(0, 4))}`,
        }) as CSSProperties,
    );
}

const FX = buildFx();
const BULBS = buildBulbs();

/**
 * Estado da tela-título do console: ativa só se o main.tsx decidiu mostrar.
 * `start` liga uma vez só (A, START, clique e Espaço podem chegar juntos); com o logo na tela,
 * um segundo A/START pula direto para o fim.
 */
export function useTitleBoot(onDone: () => void) {
  const [active, setActive] = useState(isTitlePending);
  const [phase, setPhaseState] = useState<TitlePhase>('idle');
  const phaseRef = useRef<TitlePhase>('idle');
  const startedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const setPhase = useCallback((next: TitlePhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  const finish = useCallback(() => {
    for (const timer of timersRef.current) window.clearTimeout(timer);
    timersRef.current = [];
    setActive(false);
    setPhase('idle');
    doneRef.current();
  }, [setPhase]);

  useEffect(
    () => () => {
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
      startedRef.current = false;
    },
    [],
  );

  const start = useCallback(() => {
    const press = titleBootPress({ started: startedRef.current, phase: phaseRef.current });
    if (press === 'skip') {
      finish();
      return;
    }
    if (press === 'ignore') return;
    startedRef.current = true;
    // Visto desde já: se a casca desmontar no meio da sequência, o título não volta.
    markTitleSeen(safeStorage('session'));
    sfx.unlock();
    sfx.play('start');
    let at = 0;
    for (const step of titleSteps(prefersReducedMotion())) {
      timersRef.current.push(
        window.setTimeout(() => {
          setPhase(step.phase);
          if (step.phase === 'logo') sfx.play('boot');
        }, at),
      );
      at += step.ms;
    }
    timersRef.current.push(window.setTimeout(finish, at));
  }, [finish, setPhase]);

  return { active, phase, start };
}

export function TitleScreen({ phase, onStart }: { phase: TitlePhase; onStart: () => void }) {
  const pressRef = useRef<HTMLButtonElement>(null);

  // O foco começa no PRESS START (Enter/Espaço ligam o console).
  useEffect(() => {
    pressRef.current?.focus({ preventScroll: true });
  }, []);

  // Com o título ligado, ele é o marco principal da página (a rota embaixo está escondida e inerte).
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: tocar em qualquer ponto liga; no teclado, o PRESS START (focado), A e START
    <main className="cs-title" aria-label="Tela inicial" data-phase={phase} onClick={onStart}>
      <div className="t-art">
        <svg className="t-defs" aria-hidden="true">
          <filter id="t-wind" x="0" y="0" width="100%" height="100%">
            {/* vento em degraus (troca de semente), nunca recalculado a cada quadro */}
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves={2} seed={3}>
              <animate
                attributeName="seed"
                dur="6s"
                values="3;4;5;4"
                calcMode="discrete"
                repeatCount="indefinite"
              />
            </feTurbulence>
            <feDisplacementMap
              in="SourceGraphic"
              scale={5}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <filter id="t-drift" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.004 0.05" numOctaves={1} seed={9}>
              <animate
                attributeName="seed"
                dur="14s"
                values="9;10;11;12;11;10;9"
                calcMode="discrete"
                repeatCount="indefinite"
              />
            </feTurbulence>
            <feDisplacementMap
              in="SourceGraphic"
              scale={4}
              xChannelSelector="R"
              yChannelSelector="B"
            />
          </filter>
        </svg>
        <img
          className="t-img t-base"
          src={ART}
          srcSet={TITLE_ART_SRCSET}
          width={1024}
          height={1024}
          alt="Arte de abertura: um Umbreon numa colina olhando a cidade ao pôr do sol"
          fetchPriority="high"
          decoding="async"
        />
        <img
          className="t-img t-layer t-clouds"
          src={ART}
          srcSet={TITLE_ART_SRCSET}
          width={1024}
          height={1024}
          alt=""
          decoding="async"
        />
        <img
          className="t-img t-layer t-leaves"
          src={ART}
          srcSet={TITLE_ART_SRCSET}
          width={1024}
          height={1024}
          alt=""
          decoding="async"
        />
        <i className="t-sun" aria-hidden="true" />
        <div className="t-fx" aria-hidden="true">
          {FX.map((fx, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa, gerada uma vez
            <i key={i} className={fx.cls} style={fx.style} />
          ))}
        </div>
        <svg
          className="t-lights"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="t-wire" d="M -2 15 Q 22 31 46 17 T 102 21" />
          <path className="t-wire" d="M 76 18 Q 86 46 96 54 T 102 82" />
        </svg>
        <div className="t-bulbs" aria-hidden="true">
          {BULBS.map((style, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lista fixa, gerada uma vez
            <i key={i} style={style} />
          ))}
        </div>
        <p className="t-name" aria-hidden="true">
          POKÉMON BEYOND
        </p>
        <p className="t-year" aria-hidden="true">
          2026
        </p>
        <h1 className="t-sr">Pokémon Beyond</h1>
        <button
          ref={pressRef}
          className="t-press"
          type="button"
          aria-label="PRESS START: ligar o console"
          onClick={(event) => {
            event.stopPropagation();
            onStart();
          }}
        >
          <span>PRESS START</span>
        </button>
      </div>
      {phase === 'logo' ? (
        <div className="t-boot" aria-hidden="true">
          <p className="t-boot-logo">
            <span>POKÉMON</span>
            <b>BEYOND</b>
          </p>
          <p className="t-boot-sub">HUB DO TREINADOR</p>
        </div>
      ) : null}
    </main>
  );
}
