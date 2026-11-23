import { type KeyboardEvent, type MouseEvent, type Ref, useEffect, useRef, useState } from 'react';
import { GenerationsPokemonViewer } from '../../../features/asset-lab/GenerationsPokemonViewer';
import { SpeciesPokemonImage } from '../../../visual-assets/PokemonPreviewImage';
import type { Pokemon3dCapabilityStatus } from '../../../visual-assets/pokemon3dCapability';
import type {
  PokemonFacing,
  PokemonVisualVariant,
} from '../../../visual-assets/pokemonVisualRegistry';
import { prefersReducedMotion } from '../../reducedMotion';
import { sfx } from '../../sfx';
import { padDex, type StageKey, stageKeyAction } from './speciesView';

export type StageMode = 'artwork' | 'model';

const STAGE_KEYS: ReadonlySet<string> = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]);
const DRAG_HINT = 'ARRASTE PARA GIRAR · PINÇA PARA ZOOM';
const NOTICE_MS = 2400;

export function speciesHref(dex: number): string {
  return `/pokedex/${padDex(dex)}`;
}

/**
 * Palco da ficha (protótipo `visual()`): céu e chão, o sprite de pixel animado (2D) ou o modelo do
 * GenerationsPokemonViewer (3D), o seletor 2D/3D ao lado e as setas anterior/próximo nas bordas.
 *
 * O palco é UM item do cursor (`data-cursor-adjust="x+up"`): ◀ ▶ clicam os links anterior/próximo (dentro de
 * `.pokedex-species-side-nav`, que faz o App trocar o histórico em vez de empilhar), ▲ alterna 2D/3D, ▼ desce o cursor para os dados e
 * A vira o sprite (2D) ou mostra a dica de arrastar (3D: o viewer não tem giro por código).
 * As regras do 2D/3D (preferência, capacidade, nova tentativa) ficam na página; o palco só pede.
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
  artworkReadyKey,
  previousDex,
  nextDex,
  lcd,
  onArtworkResolved,
  onModelReadyChange,
  onModelFailed,
  onChooseMode,
  onRetry,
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
}) {
  const previousRef = useRef<HTMLAnchorElement>(null);
  const nextRef = useRef<HTMLAnchorElement>(null);
  const [facing, setFacing] = useState<PokemonFacing>('front');
  // Movimento reduzido: o sprite parado no lugar do GIF animado (o GIF não obedece a CSS).
  const [reducedMotion] = useState(prefersReducedMotion);
  const spriteKey = `${artworkKey}:${facing}`;
  const spriteReady = artworkReadyKey === spriteKey;
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  const wants3d = discovered && mode === 'model';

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
    if (modelReady && wants3d)
      setNotice((current) => ({ text: DRAG_HINT, n: (current?.n ?? 0) + 1 }));
  }, [modelReady, wants3d]);

  const say = (text: string) => setNotice((current) => ({ text, n: (current?.n ?? 0) + 1 }));

  const goNeighbour = (link: HTMLAnchorElement | null) => {
    if (!link) {
      sfx.play('error');
      return;
    }
    sfx.play('cursor');
    link.click();
  };

  const toggleView = () => {
    if (!discovered) {
      sfx.play('error');
      return;
    }
    const target: StageMode = mode === 'model' ? 'artwork' : 'model';
    // Mesma regra do botão 3D desligado: sem modelo para esta espécie/variante, o 3D não abre.
    if (target === 'model' && capability === 'unsupported') {
      sfx.play('error');
      say('MODELO 3D INDISPONÍVEL');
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
    if (action === 'prev') goNeighbour(previousRef.current);
    else if (action === 'next') goNeighbour(nextRef.current);
    else toggleView();
  };

  // A (ou toque no palco): 2D vira o sprite de costas e de volta; 3D mostra a dica de arrastar.
  const onTurn = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!discovered) {
      sfx.play('error');
      return;
    }
    sfx.play('select');
    if (wants3d) {
      say(DRAG_HINT);
      return;
    }
    setFacing((current) => (current === 'front' ? 'back' : 'front'));
  };

  const stageLabel = discovered
    ? `Palco de ${name}${facing === 'back' ? ', de costas' : ''}. Setas esquerda e direita trocam a espécie, cima alterna 2D e 3D, baixo vai aos dados, A gira.`
    : `Palco do registro não identificado número ${padDex(dex)}. Setas esquerda e direita trocam a espécie.`;
  const showStatus = waitingFor3d || modelUnavailable || modelFailed;

  return (
    <div className={`pds-visual${discovered ? '' : ' is-unknown'}`}>
      <div className="pds-frame" data-cursor-cols="1">
        <div className={`pds-art${wants3d ? ' is-3d' : ''}${discovered ? '' : ' is-unknown'}`}>
          <button
            ref={stageRef}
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
            {discovered && !wants3d ? (
              <>
                <i className="pds-floor" aria-hidden="true" />
                <SpeciesPokemonImage
                  key={spriteKey}
                  dex={dex}
                  assetRole={reducedMotion ? 'pixel' : 'pixel-animated'}
                  facing={facing}
                  variant={variant}
                  className={`pds-sprite${spriteReady ? ' is-ready' : ''}`}
                  alt={`Ilustração de ${name}`}
                  decoding="async"
                  fetchPriority="high"
                  fallbackLabel="?"
                  onResolved={() => onArtworkResolved(spriteKey)}
                />
              </>
            ) : null}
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

          {showStatus ? (
            <div className={`pds-model-status${waitingFor3d ? ' is-waiting' : ''}`} role="status">
              {waitingFor3d ? <i className="pds-ball" aria-hidden="true" /> : null}
              <span className="pds-model-status-text">
                {modelFailed
                  ? 'NÃO FOI POSSÍVEL ABRIR O MODELO 3D'
                  : modelUnavailable
                    ? 'MODELO 3D INDISPONÍVEL'
                    : 'PREPARANDO MODELO 3D'}
              </span>
              {modelUnavailable || modelFailed ? (
                <span className="pds-model-actions">
                  {modelFailed ? (
                    <button
                      type="button"
                      className="pds-chip-button"
                      data-cursor=""
                      data-lcd="Procura o modelo 3D de novo."
                      onClick={onRetry}
                    >
                      TENTAR NOVAMENTE
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="pds-chip-button"
                    data-cursor=""
                    data-lcd="Volta ao sprite de pixel."
                    onClick={() => onChooseMode('artwork')}
                  >
                    VER 2D
                  </button>
                </span>
              ) : null}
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
              onClick={() => onChooseMode('artwork')}
            >
              2D
            </button>
            <button
              type="button"
              className={mode === 'model' ? 'is-on' : undefined}
              aria-pressed={mode === 'model'}
              disabled={capability === 'unsupported'}
              onClick={() => onChooseMode('model')}
            >
              3D
            </button>
          </fieldset>
        ) : null}

        <nav className="pokedex-species-side-nav" aria-label="Espécies anterior e próxima">
          {previousDex ? (
            <a ref={previousRef} className="pds-side is-previous" href={speciesHref(previousDex)}>
              <span aria-hidden="true">◀</span>
              <span className="pds-sr">Abrir espécie anterior, número {padDex(previousDex)}</span>
            </a>
          ) : (
            <span className="pds-side is-placeholder" aria-hidden="true" />
          )}
          {nextDex ? (
            <a ref={nextRef} className="pds-side is-next" href={speciesHref(nextDex)}>
              <span aria-hidden="true">▶</span>
              <span className="pds-sr">Abrir próxima espécie, número {padDex(nextDex)}</span>
            </a>
          ) : (
            <span className="pds-side is-placeholder" aria-hidden="true" />
          )}
        </nav>
      </div>
    </div>
  );
}
