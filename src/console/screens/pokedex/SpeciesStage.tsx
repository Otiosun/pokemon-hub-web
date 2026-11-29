import {
  type ComponentProps,
  type CSSProperties,
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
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
import { screenTransition } from '../../consoleTransition';
import { useFrameQueue } from '../../frameQueue';
import { prefersReducedMotion, subscribeReducedMotion } from '../../reducedMotion';
import { sfx } from '../../sfx';
import { focusCursor } from '../../useConsoleInput';
import {
  acceptStageKey,
  type Bounds,
  joinAnnouncements,
  padDex,
  pageTurnDecision,
  type StageKey,
  speciesAnnouncement,
  spriteFit,
  stageDragHint,
  stageKeyAction,
} from './speciesView';
import { knownSpriteBounds, spriteBounds } from './spriteBounds';

export type StageMode = 'artwork' | 'model';

const STAGE_KEYS: ReadonlySet<string> = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]);
const NOTICE_MS = 2400;
const NO_3D_NOTICE = '3D OFF · modelo indisponível';
/** Aviso de entrada no 3D OFF (Q4): o mesmo caminho dos avisos do palco, 2,4s. */
const OFF_NOTICE = 'Modelo 3D indisponível';
/** A frase do 3D que chega logo depois da troca de espécie vai junto com o nome (Q10). */
const ANNOUNCE_JOIN_MS = 1500;

/** Dica de arrastar: com mouse, a roda dá zoom; no toque, só o arrasto de lado gira e a pinça dá zoom (M7). */
function dragHint(): string {
  return stageDragHint(
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches,
  );
}

/** ◀ ▶ (teclado ou toque) viram a página (Ruling 4): a casca troca sem cortina, só com a trava curta. */
function turnPage() {
  sfx.play('cursor');
  screenTransition.request({ kind: 'page' }, Date.now());
}

export function speciesHref(dex: number): string {
  return `/pokedex/${padDex(dex)}`;
}

/** Props do sprite do palco (as do `SpeciesPokemonImage`): outra tela pode desenhar o seu (ex.: forma do owned). */
export type StageSpriteProps = ComponentProps<typeof SpeciesPokemonImage>;

function defaultSprite(props: StageSpriteProps): ReactNode {
  return <SpeciesPokemonImage {...props} />;
}

/** Textos de acessibilidade do palco; o que faltar fica com a frase da Pokédex. */
export type StageLabels = {
  /** aria-label do palco (padrão: "Palco de {nome}…" com as teclas). */
  stage?: string;
  /** aria-label do grupo 2D/3D. */
  modes?: string;
  /** aria-label do chip único 2D/3D (`toggleChip`): começa pelo texto à vista, "2D 3D" (WCAG 2.5.3), com aria-pressed. */
  chip?: string;
  /** aria-label da nav anterior/próximo. */
  nav?: string;
  /** Texto (só leitor de tela) do link anterior. */
  previous?: string;
  /** Texto (só leitor de tela) do link próximo. */
  next?: string;
  /**
   * O que a região viva diz ao trocar de item (padrão: "Nº 002 Ivysaur", pela troca de espécie). Com ele, a troca
   * é desta frase: dois Pokémon do jogador da mesma espécie também são anunciados (C6).
   */
  announce?: string;
};

/** O href do vizinho troca só quando a tela pede outro destino (padrão: /pokedex/NNN). */
function hrefOverride(href: string | undefined): { href?: string } {
  return href === undefined ? {} : { href };
}

type SpriteLayer = {
  key: string;
  facing: PokemonFacing;
  variant: PokemonVisualVariant;
  dex: number;
};
/** Tamanho e deslocamento do sprite (o pé do recorte visível na sombra); sem recorte, o CSS posiciona. */
type SpriteFit = {
  key: string;
  width: number;
  height: number;
  translate: string | null;
  /** 3D sem modelo: o pé sobe para cima da faixa do chão (px) e o sprite esmaecido aparece inteiro (P3). */
  lift: number;
};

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
 *
 * Outras fichas (o Pokémon do jogador) reusam o palco com props opcionais; sem elas, é a Pokédex de sempre:
 * `navClass` (a classe da nav, que faz o App trocar o histórico), `prevHref`/`nextHref` (destino dos vizinhos,
 * que existem quando `previousDex`/`nextDex` existem), `renderSprite` e `labels`.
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
  navClass = 'pokedex-species-side-nav',
  prevHref,
  nextHref,
  renderSprite = defaultSprite,
  labels,
  announceOnMount = false,
  onTurnAccepted,
  toggleChip = false,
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
  /** Classe da nav anterior/próximo (padrão `pokedex-species-side-nav`). */
  navClass?: string;
  /** Destino do vizinho anterior (padrão `/pokedex/NNN` de `previousDex`). */
  prevHref?: string;
  /** Destino do vizinho próximo (padrão `/pokedex/NNN` de `nextDex`). */
  nextHref?: string;
  /** Desenha o sprite do palco (padrão `SpeciesPokemonImage`). */
  renderSprite?: (props: StageSpriteProps) => ReactNode;
  labels?: StageLabels;
  /** A tela é remontada a cada item (a ficha do jogador): anuncia o item já ao montar (chegou por ◀ ▶). */
  announceOnMount?: boolean;
  /** ◀ ▶ aceito (primário, sem modificador, fora da trava de 250ms): a página guarda o que vai junto (C3). */
  onTurnAccepted?: () => void;
  /**
   * Desenha também o chip único de 44 × 44 que alterna 2D/3D (a ficha do jogador o mostra só na tela baixa, no
   * lugar da pílula; F4). Sem ele, é a Pokédex de sempre.
   */
  toggleChip?: boolean;
}) {
  const previousRef = useRef<HTMLAnchorElement>(null);
  const nextRef = useRef<HTMLAnchorElement>(null);
  const ownStageRef = useRef<HTMLButtonElement | null>(null);
  const frames = useFrameQueue();
  const lastNavAtRef = useRef<number | null>(null);
  const [facing, setFacing] = useState<PokemonFacing>('front');
  // Movimento reduzido acompanha o sistema (I10): o sprite parado no lugar do GIF (o GIF não obedece a CSS).
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );
  const spriteRole = reducedMotion ? 'pixel' : 'pixel-animated';
  const spriteKey = `${artworkKey}:${facing}:${spriteRole}`;
  const resolvedKey = `${artworkKey}:${facing}`;
  const [fit, setFit] = useState<SpriteFit | null>(null);
  const [shown, setShown] = useState<(SpriteLayer & SpriteFit) | null>(null);
  // Pronto = carregado e medido (a medida só existe depois do load). Não depende do aviso da página, que
  // volta a null quando o registro do jogador chega depois do sprite.
  const spriteReady = fit?.key === spriteKey;
  // `quiet`: aviso só visual (a região viva já recebeu a frase) — o do 3D OFF, escondido no computador
  const [notice, setNotice] = useState<{ text: string; n: number; quiet?: boolean } | null>(null);
  // Região viva fixa do palco (X2): o texto troca, a região nunca é remontada.
  const [live, setLive] = useState('');
  // O que identifica o item anunciado: a frase da tela, ou a espécie (padrão da Pokédex).
  const identity = labels?.announce ?? speciesAnnouncement({ dex, name, discovered });
  const identityKey = labels?.announce ?? String(dex);
  const shownKeyRef = useRef<string | null>(announceOnMount ? null : identityKey);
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
    if (!notice.quiet) setLive(notice.text);
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Estados do 3D pela mesma região (as placas do palco são só visuais).
  const modelPhrase = waitingFor3d
    ? 'Preparando o modelo 3D.'
    : model3dOff
      ? modelFailed
        ? 'Não foi possível abrir o modelo 3D.'
        : 'Modelo 3D indisponível.'
      : '';

  // Virou a página (◀ ▶) e/ou o 3D mudou de estado: uma frase só na região viva (Q10) — "Nº 002 Ivysaur.
  // Preparando o modelo 3D." A frase do 3D que chega logo depois do nome vai junto com ele (não o apaga).
  const lastSpeciesRef = useRef<{ text: string; at: number } | null>(null);
  const phraseRef = useRef('');
  useEffect(() => {
    const speciesChanged = shownKeyRef.current !== identityKey;
    const phraseChanged = phraseRef.current !== modelPhrase;
    shownKeyRef.current = identityKey;
    phraseRef.current = modelPhrase;
    if (!speciesChanged && !(phraseChanged && modelPhrase)) return;
    const now = Date.now();
    if (speciesChanged) lastSpeciesRef.current = { text: identity, at: now };
    const recent = lastSpeciesRef.current;
    const speciesPart = recent && now - recent.at < ANNOUNCE_JOIN_MS ? recent.text : '';
    setLive(joinAnnouncements([speciesPart, modelPhrase]));
  }, [identityKey, identity, modelPhrase]);

  // Entrou no 3D OFF: aviso de 2,4s no palco (Q4); a frase já foi para a região viva (acima), o aviso é quieto.
  useEffect(() => {
    if (model3dOff)
      setNotice((current) => ({ text: OFF_NOTICE, n: (current?.n ?? 0) + 1, quiet: true }));
  }, [model3dOff]);

  // O modelo acabou de aparecer: a dica de arrastar aparece uma vez.
  useEffect(() => {
    if (modelReady && wants3d)
      setNotice((current) => ({ text: dragHint(), n: (current?.n ?? 0) + 1 }));
  }, [modelReady, wants3d]);

  // Escala inteira do sprite medida pelo recorte visível do PNG (sem a sobra transparente, P1): até 3×, com o
  // pé do recorte no centro da sombra (24% do chão) e a cabeça dentro do palco; refeita quando o palco muda.
  const offRef = useRef(model3dOff);
  offRef.current = model3dOff;
  // A chave do sprite atual (K1): a medida assíncrona de uma chave antiga é descartada — senão ela grava um
  // `fit` de outra chave e o sprite novo nunca fica pronto (escondido).
  const measureKeyRef = useRef(spriteKey);
  measureKeyRef.current = spriteKey;
  const measure = useCallback((key: string) => {
    const stage = ownStageRef.current;
    const img = stage?.querySelector<HTMLImageElement>(`img[data-sprite-key="${key}"]`);
    if (!stage || !img?.naturalWidth) return;
    const { naturalWidth: width, naturalHeight: height } = img;
    const strip = stage.parentElement?.querySelector<HTMLElement>('.pds-model-status.is-strip');
    const lift = offRef.current && strip ? strip.offsetHeight + 10 : 0;
    const place = (bounds: Bounds | null) => {
      if (measureKeyRef.current !== key) return;
      const placed = spriteFit({
        width,
        height,
        bounds,
        boxWidth: stage.clientWidth * 0.86,
        // o pé fica a 24% do chão: sobram 76% para cima, menos 2% de respiro; com a faixa do 3D, o que sobra
        // acima dela
        boxHeight: lift ? stage.clientHeight - lift - 8 : stage.clientHeight * 0.74,
        max: 3,
      });
      setFit({
        key,
        width: width * placed.scale,
        height: height * placed.scale,
        translate: bounds ? `calc(-50% + ${placed.offsetX}px) ${placed.offsetY}px` : null,
        lift,
      });
    };
    // Recorte já lido deste endereço (Q11): o resize mede na hora, sem fetch nem canvas de novo.
    const src = img.currentSrc || img.src;
    const known = knownSpriteBounds(src);
    if (known) place(known);
    else void spriteBounds(src).then(place);
  }, []);

  // A faixa do 3D apareceu ou saiu: o sprite é medido de novo (sobe acima dela ou volta à sombra).
  // biome-ignore lint/correctness/useExhaustiveDependencies: a faixa (model3dOff) é o gatilho
  useEffect(() => {
    measure(spriteKey);
  }, [model3dOff, measure]);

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
    setShown({
      key: spriteKey,
      facing,
      variant,
      dex,
      width: fit.width,
      height: fit.height,
      translate: fit.translate,
      lift: fit.lift,
    });
  }, [spriteReady, fit, spriteKey, facing, variant, dex]);

  const say = (text: string) => setNotice((current) => ({ text, n: (current?.n ?? 0) + 1 }));

  const focusStage = () => {
    frames.frame(() => {
      const stage = ownStageRef.current;
      const screen = stage?.closest<HTMLElement>('#console-screen');
      if (stage && screen) focusCursor(screen, stage, { scroll: false });
    });
  };

  // Teclado (◀ ▶) e toque nas setas: o mesmo caminho; o som e o pedido de "virar a página" saem pelo clique
  // do link.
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
    if (!acceptStageKey({ action, repeat: event.repeat, now, lastAt: lastNavAtRef.current }))
      return;
    if (action === 'toggle-view') {
      chooseMode(mode === 'model' ? 'artwork' : 'model');
      return;
    }
    // o clique do link decide e marca a hora da troca (o mesmo limite do toque, Q7)
    goNeighbour(action === 'prev' ? previousRef.current : nextRef.current);
  };

  // ◀ ▶ pelo clique (teclado, toque ou mouse, Q7): só o primário sem modificadores vira a página; o botão do meio
  // e Ctrl/Meta/Shift/Alt ficam com o navegador; cedo demais (< 250ms da última troca), o clique não faz nada.
  const onSideClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const now = performance.now();
    const decision = pageTurnDecision({
      button: event.button,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      now,
      lastAt: lastNavAtRef.current,
    });
    if (decision === 'native') return;
    if (decision === 'block') {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    lastNavAtRef.current = now;
    onTurnAccepted?.();
    turnPage();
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

  const stageLabel =
    labels?.stage ??
    (discovered
      ? `Palco de ${name}${facing === 'back' ? ', de costas' : ''}. Setas esquerda e direita trocam a espécie, cima alterna 2D e 3D, baixo vai aos dados${wants3d ? '' : ', A gira'}.`
      : `Palco do registro não identificado número ${padDex(dex)}. Setas esquerda e direita trocam a espécie.`);

  // Camadas do sprite: o anterior (enquanto o novo carrega) e o atual, com chaves estáveis.
  const layers: (SpriteLayer & { previous: boolean })[] = [];
  if (showSprite && !spriteReady && shown && shown.dex === dex && shown.key !== spriteKey) {
    layers.push({ ...shown, previous: true });
  }
  if (showSprite) layers.push({ key: spriteKey, facing, variant, dex, previous: false });

  const spriteStyle = (layer: SpriteLayer & { previous: boolean }): CSSProperties | undefined => {
    const size = layer.previous ? shown : fit?.key === layer.key ? fit : null;
    if (!size) return undefined;
    return {
      width: size.width,
      height: size.height,
      ...(size.translate ? { translate: size.translate } : {}),
      ...(size.lift ? { bottom: size.lift } : {}),
    };
  };

  const navLabel = labels?.nav ?? 'Espécies anterior e próxima';
  const sideLinks = (
    <>
      {previousDex ? (
        <a
          ref={previousRef}
          className="pds-side is-previous"
          href={speciesHref(previousDex)}
          {...hrefOverride(prevHref)}
          onClick={onSideClick}
        >
          <span aria-hidden="true">◀</span>
          <span className="pds-sr">
            {labels?.previous ?? `Abrir espécie anterior, número ${padDex(previousDex)}`}
          </span>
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
          {...hrefOverride(nextHref)}
          onClick={onSideClick}
        >
          <span aria-hidden="true">▶</span>
          <span className="pds-sr">
            {labels?.next ?? `Abrir próxima espécie, número ${padDex(nextDex)}`}
          </span>
        </a>
      ) : (
        <span className="pds-side is-next is-placeholder" aria-hidden="true">
          ▶
        </span>
      )}
    </>
  );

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
            {showSprite && !model3dOff ? <i className="pds-floor" aria-hidden="true" /> : null}
            {layers.map((layer) => (
              <Fragment key={layer.key}>
                {renderSprite({
                  dex: layer.dex,
                  assetRole: spriteRole,
                  facing: layer.facing,
                  variant: layer.variant,
                  className: `pds-sprite${layer.previous || spriteReady ? ' is-ready' : ''}${layer.previous ? ' is-previous' : ''}${model3dOff ? ' is-faded' : ''}`,
                  style: spriteStyle(layer),
                  // a proporção antes de carregar; o tamanho à vista é o do encaixe (style) ou o natural (CSS)
                  width: 96,
                  height: 96,
                  'data-sprite-key': layer.key,
                  alt: layer.previous ? '' : `Ilustração de ${name}`,
                  decoding: 'async',
                  fetchPriority: 'high',
                  fallbackLabel: '?',
                  onResolved: () => {
                    if (layer.previous) return;
                    onArtworkResolved(resolvedKey);
                    measure(layer.key);
                  },
                } as StageSpriteProps)}
              </Fragment>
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
            <div className="pds-model-status is-waiting" aria-hidden="true">
              <i className="pds-ball" aria-hidden="true" />
              <span className="pds-model-status-text">PREPARANDO MODELO 3D</span>
            </div>
          ) : null}

          {/* 3D sem modelo: o sprite 2D continua no palco (esmaecido, inteiro), a placa "3D OFF" fica no canto do
              céu e os botões numa faixa só no chão (R7, P3). */}
          {model3dOff ? (
            <b className="pds-model-plate" aria-hidden="true">
              3D OFF
            </b>
          ) : null}
          {model3dOff ? (
            <div className="pds-model-status is-strip">
              <span className="pds-model-status-line" aria-hidden="true">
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
                  className="pds-chip-button is-2d"
                  data-cursor=""
                  data-sfx=""
                  data-lcd="Volta ao sprite de pixel."
                  aria-label="Ver 2D"
                  onClick={() => {
                    chooseMode('artwork');
                    focusStage();
                  }}
                >
                  <span className="pds-chip-long" aria-hidden="true">
                    VER{' '}
                  </span>
                  2D
                </button>
              </span>
            </div>
          ) : null}

          {notice ? (
            <p
              className={`pds-notice${notice.quiet ? ' is-off' : ''}`}
              aria-hidden="true"
              key={notice.n}
            >
              {notice.text}
            </p>
          ) : null}
          {/* Avisos do palco para o leitor de tela: uma região fixa, só o texto troca (X2). */}
          <p className="pds-sr" role="status">
            {live}
          </p>
        </div>

        {discovered ? (
          <fieldset
            className="pds-tog"
            aria-label={labels?.modes ?? 'Modo de visualização da espécie'}
          >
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

        {/* chip único 2D/3D (F4): um toque alterna; o nome é fixo e aria-pressed diz se o 3D está ligado */}
        {discovered && toggleChip ? (
          <button
            type="button"
            className={`pds-tog-chip${mode === 'model' ? ' is-3d' : ''}`}
            aria-label={labels?.chip ?? '2D 3D: ver em 3D'}
            aria-pressed={mode === 'model'}
            aria-disabled={mode === 'artwork' && capability === 'unsupported' ? true : undefined}
            onFocus={on3dIntent}
            onPointerDown={on3dIntent}
            onClick={() => chooseMode(mode === 'model' ? 'artwork' : 'model')}
          >
            <span className={mode === 'artwork' ? 'is-on' : undefined} aria-hidden="true">
              2D
            </span>
            <span className={mode === 'model' ? 'is-on' : undefined} aria-hidden="true">
              3D
            </span>
          </button>
        ) : null}

        {/* a classe da Pokédex fica escrita por extenso (o App troca o histórico por causa dela); outra ficha
            passa a sua */}
        {navClass === 'pokedex-species-side-nav' ? (
          <nav className="pokedex-species-side-nav" aria-label={navLabel}>
            {sideLinks}
          </nav>
        ) : (
          <nav className={navClass} aria-label={navLabel}>
            {sideLinks}
          </nav>
        )}
      </div>
    </div>
  );
}
