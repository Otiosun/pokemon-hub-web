import { type CSSProperties, type SyntheticEvent, useEffect, useRef, useState } from 'react';
import type { OwnedPokemonView } from '../../../features/collection/ownedPokemonView';
import { OwnedPokemonImage } from '../../../visual-assets/PokemonPreviewImage';
import { type Bounds, spriteFit } from '../pokedex/speciesView';
import { knownSpriteBounds, spriteBounds } from '../pokedex/spriteBounds';
import { hasOwnSprite } from './ownedDetailView';
import './owned-parts.css';

type SpriteProps = {
  pokemon: Pick<OwnedPokemonView, 'dex' | 'shiny' | 'formSlug' | 'speciesSlug'>;
  max?: number;
  eager?: boolean;
  /** width/height do <img> (o tamanho natural do sprite); sem ele, nada muda nas telas que já usam a peça */
  size?: number;
};

/**
 * Um só ResizeObserver para todos os sprites da tela (uma Box tem 30): cada caixa registra o que fazer quando muda
 * de tamanho.
 */
const resizeHandlers = new Map<Element, () => void>();
let sharedObserver: ResizeObserver | null = null;

function watchResize(box: Element, handler: () => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => undefined;
  sharedObserver ??= new ResizeObserver((entries) => {
    for (const entry of entries) resizeHandlers.get(entry.target)?.();
  });
  resizeHandlers.set(box, handler);
  sharedObserver.observe(box);
  return () => {
    resizeHandlers.delete(box);
    sharedObserver?.unobserve(box);
  };
}

/** Se o recorte visível não chega a tempo (sem CORS, rede lenta), o sprite aparece em 1× assim mesmo (P2). */
const FALLBACK_MS = 300;

/**
 * Sprite de pixel do Pokémon do jogador numa caixa fixa (cartões, slots e linhas da Box e do Time): a mesma peça
 * em todo lugar (A4). Respeita a forma (`formSlug`/`speciesSlug`); escala inteira medida pelo recorte visível (até
 * `max`, menor só quando nem 1× cabe) e com os pés no fundo da caixa — nada vaza da caixa. A caixa mudou de tamanho:
 * o encaixe é refeito (P1). Sem catálogo, forma sem sprite ou sprite que falhou: o "?" de reserva.
 * Outro Pokémon no mesmo lugar (troca na Box): a peça é remontada, sem medida velha (K1).
 */
export function OwnedSprite(props: SpriteProps) {
  const { dex, shiny, formSlug, speciesSlug } = props.pokemon;
  return <SeatedSprite key={`${dex}:${shiny}:${formSlug}:${speciesSlug}`} {...props} />;
}

function SeatedSprite({ pokemon, max = 1, eager = false, size }: SpriteProps) {
  const [failed, setFailed] = useState(false);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const boxRef = useRef<HTMLSpanElement>(null);

  // Encaixa o sprite na caixa: escala inteira pelo recorte visível, pés no fundo. Resultado de um endereço que
  // já não é o da imagem (a fonte mudou no meio) é descartado.
  const seat = (img: HTMLImageElement, bounds: Bounds | null) => {
    const box = boxRef.current;
    if (!box || !img.isConnected || !img.naturalWidth) return;
    const { naturalWidth: width, naturalHeight: height } = img;
    const fit = spriteFit({
      width,
      height,
      bounds,
      boxWidth: box.clientWidth,
      boxHeight: box.clientHeight,
      max,
    });
    setStyle({
      width: width * fit.scale,
      height: height * fit.scale,
      translate: `calc(-50% + ${fit.offsetX}px) ${fit.offsetY}px`,
      visibility: 'visible',
    });
  };

  const measure = (img: HTMLImageElement) => {
    const src = img.currentSrc || img.src;
    const known = knownSpriteBounds(src);
    if (known !== undefined) {
      seat(img, known);
      return;
    }
    const fallback = window.setTimeout(() => {
      setStyle((current) => current ?? { visibility: 'visible' });
    }, FALLBACK_MS);
    void spriteBounds(src).then((bounds) => {
      window.clearTimeout(fallback);
      if ((img.currentSrc || img.src) !== src) return;
      seat(img, bounds);
    });
  };

  // A caixa mudou de tamanho (girar o celular, outra largura): refaz o encaixe com o recorte já lido (P1).
  // biome-ignore lint/correctness/useExhaustiveDependencies: o observador é ligado uma vez por peça
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    return watchResize(box, () => {
      const img = box.querySelector('img');
      if (img?.complete && img.naturalWidth) measure(img);
    });
  }, []);

  if (pokemon.dex === null || failed || !hasOwnSprite(pokemon.formSlug, pokemon.speciesSlug)) {
    return (
      <span className="owned-sprite-missing" aria-hidden="true">
        ?
      </span>
    );
  }
  const onErrorCapture = (event: SyntheticEvent<HTMLElement>) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.dataset.assetRole === 'pixel') setFailed(true);
  };
  const onLoadCapture = (event: SyntheticEvent<HTMLElement>) => {
    if (event.target instanceof HTMLImageElement) measure(event.target);
  };
  return (
    <span
      ref={boxRef}
      className="owned-sprite"
      onErrorCapture={onErrorCapture}
      onLoadCapture={onLoadCapture}
    >
      <OwnedPokemonImage
        dex={pokemon.dex}
        assetRole="pixel"
        shiny={pokemon.shiny}
        formSlug={pokemon.formSlug}
        speciesSlug={pokemon.speciesSlug}
        alt=""
        aria-hidden="true"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fallbackLabel="?"
        // a proporção antes de carregar (o sprite de 96px); o tamanho à vista é o do encaixe (style) ou o natural
        width={size ?? 96}
        height={size ?? 96}
        {...(style ? { style } : {})}
      />
    </span>
  );
}
