import { type CSSProperties, type SyntheticEvent, useState } from 'react';
import type { OwnedPokemonView } from '../../../features/collection/ownedPokemonView';
import { OwnedPokemonImage } from '../../../visual-assets/PokemonPreviewImage';
import { spriteFit } from '../pokedex/speciesView';
import { spriteBounds } from '../pokedex/spriteBounds';
import { hasOwnSprite } from './ownedDetailView';
import './owned-parts.css';

type Seated = { src: string; style: CSSProperties };

/**
 * Sprite de pixel do Pokémon do jogador numa caixa fixa (cartões, slots e linhas da Box e do Time): a mesma peça
 * em todo lugar (A4). Respeita a forma (`formSlug`/`speciesSlug`); escala inteira medida pelo recorte visível (até
 * `max`, menor só quando nem 1× cabe) e com os pés no fundo da caixa — nada vaza da caixa. Até a medida chegar, o
 * sprite fica escondido (sem pulo de tamanho). Sem catálogo, forma sem sprite ou sprite que falhou: o "?" de reserva.
 */
export function OwnedSprite({
  pokemon,
  max = 1,
  eager = false,
}: {
  pokemon: Pick<OwnedPokemonView, 'dex' | 'shiny' | 'formSlug' | 'speciesSlug'>;
  max?: number;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [seated, setSeated] = useState<Seated | null>(null);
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
    const img = event.target;
    const box = event.currentTarget;
    if (!(img instanceof HTMLImageElement) || !img.naturalWidth) return;
    const src = img.currentSrc || img.src;
    const { naturalWidth: width, naturalHeight: height } = img;
    const boxWidth = box.clientWidth;
    const boxHeight = box.clientHeight;
    void spriteBounds(src).then((bounds) => {
      const fit = spriteFit({ width, height, bounds, boxWidth, boxHeight, max });
      setSeated({
        src,
        style: {
          width: width * fit.scale,
          height: height * fit.scale,
          translate: `calc(-50% + ${fit.offsetX}px) ${fit.offsetY}px`,
          visibility: 'visible',
        },
      });
    });
  };
  return (
    <span className="owned-sprite" onErrorCapture={onErrorCapture} onLoadCapture={onLoadCapture}>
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
        {...(seated ? { style: seated.style } : {})}
      />
    </span>
  );
}
