import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { GenerationsPokemonViewer } from '../../../features/asset-lab/GenerationsPokemonViewer';
import { SpeciesPokemonImage } from '../../../visual-assets/PokemonPreviewImage';
import type { Pokemon3dCapabilityStatus } from '../../../visual-assets/pokemon3dCapability';
import type {
  PokemonFacing,
  PokemonVisualVariant,
} from '../../../visual-assets/pokemonVisualRegistry';
import { prefersReducedMotion, subscribeReducedMotion } from '../../reducedMotion';
import { sfx } from '../../sfx';
import { focusCursor } from '../../useConsoleInput';
import { acceptStageKey, padDex, type StageKey, spriteScale, stageKeyAction } from './speciesView';

export type StageMode = 'artwork' | 'model';

const STAGE_KEYS: ReadonlySet<string> = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]);
const NOTICE_MS = 2400;
const NO_3D_NOTICE = '3D OFF · modelo indisponível';

/** Dica de arrastar: com mouse, a roda dá zoom; no toque, a pinça (I10). */
function dragHint(): string {
  const fine = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
  return fine ? 'Arraste para girar · roda para zoom' : 'Arraste para girar · pinça para zoom';
}

export function speciesHref(dex: number): string {
  return `/pokedex/${padDex(dex)}`;
}

type SpriteLayer = { key: string; facing: PokemonFacing; variant: PokemonVisualVariant; dex: number };
type SpriteFit = { key: string; width: number; height: number };

/**
 * Palco da ficha (protótipo `visual()`): céu e chão, o sprite de pixel animado (2D) ou o modelo do
 * GenerationsPokemonViewer (3D), o seletor 2D/3D e as setas anterior/próximo fora da moldura.
 *
 * O palco é UM item do cursor (`data-cursor-adjust="x+up"`): ◀ ▶ clicam os links anterior/próximo (dentro de
 * `.pokedex-species-side-nav`, que faz o App trocar o histórico em vez de empilhar), ▲ alterna 2D/3D, ▼ desce o
 * cursor para os dados e A vira o sprite (2D) ou mostra a dica de arrastar (3D pronto: o viewer não tem giro por
 * código). Tocar as setas e o seletor passa pelos mesmos caminhos (com som). Segurar ▲ não repete; segurar ◀ ▶
 * anda no máximo a cada 250ms (Ruling 3). As regras do 2D/3D (preferência, capacidade, nova tentativa) ficam na
 * página; o palco só pede.
 *
 * O sprite fica em escala inteira a partir do tamanho natural (até 3× no computador, 2× no celular) e com os pés
 * no centro da sombra (R1); ao virar, o sprite anterior fica até o novo carregar (I10).
 */
export function SpeciesStage({
  stageRef,
  dex,
  name,
  discovered,
  slug,
  variant,
  mode,
  capability,
  modelCanRender,
  modelReady,
  waitingFor3d,
  modelUnavailable,
  modelFailed,
  artworkKey,
  previousDex,
  nextDex,
  lcd,
  onArtworkResolved,
  onModelReadyChange,
  onModelFailed,
  onChooseMode,
  onRetry,
  on3dIntent,
}: {
  stageRef: Ref<HTMLButtonElement>;
  dex: number;
  /** Nome só quando descoberto ('' no desconhecido: nada vaza para o palco). */
  name: string;
  discovered: boolean;
  slug: string;
  variant: PokemonVisualVariant;
  mode: StageMode;
  capability: Pokemon3dCapabilityStatus;
  modelCanRender: boolean;
  modelReady: boolean;
  waitingFor3d: boolean;
  modelUnavailable: boolean;
  modelFailed: boolean;
  artworkKey: string;
  /** Chave do sprite já pronto (`dex:variante:lado`): o sprite de costas nasce "não pronto". */
  artworkReadyKey: string | null;
  previousDex: number | null;
  nextDex: number | null;
  lcd: { title: string; text: string };
  onArtworkResolved: (spriteKey: string) => void;
  onModelReadyChange: (ready: boolean) => void;
  onModelFailed: () => void;
  onChooseMode: (mode: StageMode) => void;
  onRetry: () => void;
  /** O jogador mostrou que quer o 3D (foco/toque no 3D, ▲): a página pode aquecer o modelo (A4). */
  on3dIntent: () => void;
}) {
  const previousRef = useRef<HTMLAnchorElement>(null);
  const nextRef = useRef<HTMLAnchorElement>(null);
  const ownStageRef = useRef<HTMLButtonElement | null>(null);
  const lastNavAtRef = useRef<number | null>(null);
  const [facing, setFacing] = useState<PokemonFacing>('front');
  // Movimento reduzido acompanha o sistema (I10): o sprite parado no lugar do GIF (o GIF não obedece a CSS).
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false);
  const spriteRole = reducedMotion ? 'pixel' : 'pixel-animated';
  const spriteKey = `${artworkKey}:${facing}:${spriteRole}`;
  const resolvedKey = `${artworkKey}:${facing}`;
  const [fit, setFit] = useState<SpriteFit | null>(null);
  const [shown, setShown] = useState<(SpriteLayer & SpriteFit) | null>(null);
  // Pronto = carregado e medido (a medida só existe depois do load). Não depende do aviso da página, que
  // volta a null quando o registro do jogador chega depois do sprite.
  const spriteReady = fit?.key === spriteKey;
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  const wants3d = discovered && mode === 'model';
  const model3dOff = wants3d && (modelFailed || modelUnavailable);
  const showSprite = discovered && (!wants3d || model3dOff);

  const setStageRef = useCallback(
    (el: HTMLButtonElement | null) => {
      ownStageRef.current = el;
      if (typeof stageRef === 'function') stageRef(el);
      else if (stageRef) (stageRef as { current: HTMLButtonElement | null }).current = el;
    },
    [stageRef],
  );

  // Outra espécie ou outra variante: o sprite volta de frente e a dica some.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de espécie/variante é o gatilho
  useEffect(() => {
    setFacing('front');
    setNotice(null);
  }, [dex, variant]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // O modelo acabou de aparecer: a dica de arrastar aparece uma vez.
  useEffect(() => {
    if (modelReady && wants3d) setNotice((current) => ({ text: dragHint(), n: (current?.n ?? 0) + 1 }));
  }, [modelReady, wants3d]);

  // Escala inteira do sprite a partir do tamanho natural; refeita quando o palco muda de tamanho.
  const measure = useCallback((key: string) => {
    const stage = ownStageRef.current;
    const img = stage?.querySelector<HTMLImageElement>(`img[data-sprite-key="${key}"]`);
    if (!stage || !img?.naturalWidth) return;
    const boxWidth = stage.clientWidth;
    const boxHeight = stage.clientHeight;
    const scale = spriteScale({
      width: img.naturalWidth,
      height: img.naturalHeight,
      boxWidth: boxWidth * 0.86,
      boxHeight: boxHeight * 0.7,
      max: boxWidth >= 280 ? 3 : 2,
    });
    setFit({ key, width: img.naturalWidth * scale, height: img.naturalHeight * scale });
  }, []);

  useEffect(() => {
    const stage = ownStageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure(spriteKey));
    observer.observe(stage);
    return () => observer.disconnect();
  }, [measure, spriteKey]);

  // O sprite pronto passa a ser o "anterior" que fica na tela enquanto o próximo carrega.
  useEffect(() => {
    if (!spriteReady || !fit) return;
    setShown({ key: spriteKey, facing, variant, dex, width: fit.width, height: fit.height });
  }, [spriteReady, fit, spriteKey, facing, variant, dex]);

  const say = (text: string) => setNotice((current) => ({ text, n: (current?.n ?? 0) + 1 }));

  const focusStage = () => {
    requestAnimationFrame(() => {
      const stage = ownStageRef.current;
      const screen = stage?.closest<HTMLElement>('#console-screen');
      if (stage && screen) focusCursor(screen, stage, { scroll: false });
    });
  };

  // Teclado (◀ ▶) e toque nas setas: o mesmo caminho; o som sai pelo clique do link.
  const goNeighbour = (link: HTMLAnchorElement | null) => {
    if (!link) {
      sfx.play('error');
      return;
    }
    link.click();
  };

  // ▲, o seletor 2D/3D e "VER 2D": o mesmo caminho (com som). Sem modelo para esta espécie/variante, o 3D
  // não abre e o palco avisa.
  const chooseMode = (target: StageMode) => {
    if (!discovered) {
      sfx.play('error');
      return;
    }
    if (target === 'model') on3dIntent();
    if (target === mode) return;
    if (target === 'model' && capability === 'unsupported') {
      sfx.play('error');
      say(NO_3D_NOTICE);
      return;
    }
    sfx.play('skin');
    onChooseMode(target);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!STAGE_KEYS.has(event.key)) return;
    const action = stageKeyAction(event.key as StageKey);
    // ▼ é do cursor: a tecla segue para o console, que desce até os dados.
    if (action === 'move') return;
    event.preventDefault();
    event.stopPropagation();
    const now = performance.now();
    if (!acceptStageKey({ action, repeat: event.repeat, now, lastAt: lastNavAtRef.current })) return;
    if (action === 'toggle-view') {
      chooseMode(mode === 'model' ? 'artwork' : 'model');
      return;
    }
    lastNavAtRef.current = now;
    goNeighbour(action === 'prev' ? previousRef.current : nextRef.current);
  };

  // A (ou toque no palco): 2D vira o sprite de costas e de volta; 3D pronto mostra a dica de arrastar;
  // 3D carregando ou sem modelo: só o som de erro (nada de prometer girar, I4).
  const onTurn = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!discovered) {
      sfx.play('error');
      return;
    }
    if (wants3d) {
      if (modelReady && modelCanRender) {
        sfx.play('select');
        say(dragHint());
      } else {
        sfx.play('error');
      }
      return;
    }
    sfx.play('select');
    setFacing((current) => (current === 'front' ? 'back' : 'front'));
  };

  const stageLabel = discovered
    ? `Palco de ${name}${facing === 'back' ? ', de costas' : ''}. Setas esquerda e direita trocam a espécie, cima alterna 2D e 3D, baixo vai aos dados${wants3d ? '' : ', A gira'}.`
    : `Palco do registro não identificado número ${padDex(dex)}. Setas esquerda e direita trocam a espécie.`;

  // Camadas do sprite: o anterior (enquanto o novo carrega) e o atual, com chaves estáveis.
  const layers: (SpriteLayer & { previous: boolean })[] = [];
  if (showSprite && !spriteReady && shown && shown.dex === dex && shown.key !== spriteKey) {
    layers.push({ ...shown, previous: true });
  }
  if (showSprite) layers.push({ key: spriteKey, facing, variant, dex, previous: false });

  const spriteStyle = (layer: SpriteLayer & { previous: boolean }): CSSProperties | undefined => {
    if (layer.previous && shown) return { width: shown.width, height: shown.height };
    return fit?.key === layer.key ? { width: fit.width, height: fit.height } : undefined;
  };

  return (
    <div className={`pds-visual${discovered ? '' : ' is-unknown'}`}>
      <div className="pds-frame" data-cursor-cols="1">
        <div
          className={`pds-art${wants3d && !model3dOff ? ' is-3d' : ''}${discovered ? '' : ' is-unknown'}${model3dOff ? ' is-3d-off' : ''}`}
        >
          <button
            ref={setStageRef}
            type="button"
            className="pds-stage"
            data-cursor=""
            data-cursor-adjust="x+up"
            data-sfx=""
            data-lcd-title={lcd.title}
            data-lcd={lcd.text}
            aria-label={stageLabel}
            onKeyDown={onKeyDown}
            onClick={onTurn}
          >
            {showSprite ? <i className="pds-floor" aria-hidden="true" /> : null}
            {layers.map((layer) => (
              <SpeciesPokemonImage
                key={layer.key}
                dex={layer.dex}
                assetRole={spriteRole}
                facing={layer.facing}
                variant={layer.variant}
                className={`pds-sprite${layer.previous || spriteReady ? ' is-ready' : ''}${layer.previous ? ' is-previous' : ''}${model3dOff ? ' is-faded' : ''}`}
                style={spriteStyle(layer)}
                data-sprite-key={layer.key}
                alt={layer.previous ? '' : `Ilustração de ${name}`}
                decoding="async"
                fetchPriority="high"
                fallbackLabel="?"
                onResolved={() => {
                  if (layer.previous) return;
                  onArtworkResolved(resolvedKey);
                  measure(layer.key);
                }}
              />
            ))}
            {!discovered ? (
              <span className="pds-unknown-mark" aria-hidden="true">
                ?
              </span>
            ) : null}
          </button>

          {modelCanRender ? (
            <div className={`pds-model${modelReady ? ' is-ready' : ''}`} aria-busy={!modelReady}>
              <GenerationsPokemonViewer
                key={`${dex}-${slug}-${variant}`}
                species={slug}
                name={name}
                onReadyChange={onModelReadyChange}
                onFailedSpeciesChange={onModelFailed}
              />
            </div>
          ) : null}

          {waitingFor3d ? (
            <div className="pds-model-status is-waiting" role="status">
              <i className="pds-ball" aria-hidden="true" />
              <span className="pds-model-status-text">PREPARANDO MODELO 3D</span>
            </div>
          ) : null}

          {/* 3D sem modelo: o sprite 2D continua no palco (esmaecido) e a placa vira uma faixa no chão (R7). */}
          {model3dOff ? (
            <div className="pds-model-status is-strip" role="status">
              <b className="pds-model-plate">3D OFF</b>
              <span className="pds-model-status-line">
                {modelFailed ? 'Não foi possível abrir o modelo 3D.' : 'Modelo 3D indisponível.'}
              </span>
              <span className="pds-model-actions">
                {modelFailed ? (
                  <button
                    type="button"
                    className="pds-chip-button"
                    data-cursor=""
                    data-lcd="Procura o modelo 3D de novo."
                    aria-label="Tentar novamente"
                    onClick={() => {
                      onRetry();
                      focusStage();
                    }}
                  >
                    TENTAR
                  </button>
                ) : null}
                <button
                  type="button"
                  className="pds-chip-button"
                  data-cursor=""
                  data-sfx=""
                  data-lcd="Volta ao sprite de pixel."
                  onClick={() => {
                    chooseMode('artwork');
                    focusStage();
                  }}
                >
                  VER 2D
                </button>
              </span>
            </div>
          ) : null}

          {notice ? (
            <p className="pds-notice" role="status" key={notice.n}>
              {notice.text}
            </p>
          ) : null}
        </div>

        {discovered ? (
          <fieldset className="pds-tog" aria-label="Modo de visualização da espécie">
            <button
              type="button"
              className={mode === 'artwork' ? 'is-on' : undefined}
              aria-pressed={mode === 'artwork'}
              onClick={() => chooseMode('artwork')}
            >
              2D
            </button>
            {/* aria-disabled (não disabled): tocar no 3D sem modelo dá o som de erro e o aviso (I6) */}
            <button
              type="button"
              className={mode === 'model' ? 'is-on' : undefined}
              aria-pressed={mode === 'model'}
              aria-disabled={capability === 'unsupported'}
              onFocus={on3dIntent}
              onPointerDown={on3dIntent}
              onClick={() => chooseMode('model')}
            >
              3D
            </button>
          </fieldset>
        ) : null}

        <nav className="pokedex-species-side-nav" aria-label="Espécies anterior e próxima">
          {previousDex ? (
            <a
              ref={previousRef}
              className="pds-side is-previous"
              href={speciesHref(previousDex)}
              onClick={() => sfx.play('cursor')}
            >
              <span aria-hidden="true">◀</span>
              <span className="pds-sr">Abrir espécie anterior, número {padDex(previousDex)}</span>
            </a>
          ) : (
            <span className="pds-side is-previous is-placeholder" aria-hidden="true">
              ◀
            </span>
          )}
          {nextDex ? (
            <a
              ref={nextRef}
              className="pds-side is-next"
              href={speciesHref(nextDex)}
              onClick={() => sfx.play('cursor')}
            >
              <span aria-hidden="true">▶</span>
              <span className="pds-sr">Abrir próxima espécie, número {padDex(nextDex)}</span>
            </a>
          ) : (
            <span className="pds-side is-next is-placeholder" aria-hidden="true">
              ▶
            </span>
          )}
        </nav>
      </div>
    </div>
  );
}
