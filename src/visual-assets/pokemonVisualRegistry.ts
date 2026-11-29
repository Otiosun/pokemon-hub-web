import { getPokemonAssetUrl } from './assetBaseUrl';
import { resolveTypeIconPath } from './TypeIcon';

export type PokemonVisualVariant = 'regular' | 'shiny';
export type PokemonImageRole =
  | 'official-artwork'
  | 'home-artwork'
  | 'icon'
  | 'portrait'
  | 'pixel'
  | 'pixel-animated';
export type PokemonFacing = 'front' | 'back';

export type PokemonSpeciesVisualAssets = {
  artworkHome: string;
  artworkOfficial: string;
  icon: string;
  portrait: string;
};

export type PokemonVisualImageSource = {
  role: PokemonImageRole;
  provider: VisualProviderId;
  src: string;
};

export type Pokemon3dAssetUrls = {
  manifest: string;
  asset: (filename: string) => string;
};

export type VisualProviderId =
  | 'pokeapi-home'
  | 'pokeapi-official-artwork'
  | 'pokeapi-gen8-icon'
  | 'pokeapi-core-sprite'
  | 'pokeapi-animated-sprite'
  | 'pmdcollab-portrait'
  | 'partywhale-type-icons'
  | 'generations-cobblemon-3d';

export const POKEMON_VISUAL_PROVIDERS: Readonly<Record<VisualProviderId, {
  role: string;
  source: string;
  rights: string;
}>> = {
  'pokeapi-home': {
    role: 'species-first-paint',
    source: 'PokeAPI/sprites · HOME artwork',
    rights: 'pokemon-derived',
  },
  'pokeapi-official-artwork': {
    role: 'species-record-artwork',
    source: 'PokeAPI/sprites · official artwork',
    rights: 'pokemon-derived',
  },
  'pokeapi-gen8-icon': {
    role: 'lightweight-navigation-icon',
    source: 'PokeAPI/sprites · generation-viii icons',
    rights: 'pokemon-derived',
  },
  'pokeapi-core-sprite': {
    role: 'lightweight-shiny-navigation-sprite',
    source: 'PokeAPI/sprites · core sprites',
    rights: 'pokemon-derived',
  },
  'pokeapi-animated-sprite': {
    role: 'pixel-animated-sprite',
    source: 'PokeAPI/sprites · generation-v animated sprites',
    rights: 'pokemon-derived',
  },
  'pmdcollab-portrait': {
    role: 'owned-pokemon-portrait',
    source: 'PMDCollab/SpriteCollab',
    rights: 'mixed-community-and-official-derived',
  },
  'partywhale-type-icons': {
    role: 'pokemon-type-symbol',
    source: 'partywhale/pokemon-type-icons',
    rights: 'MIT',
  },
  'generations-cobblemon-3d': {
    role: 'field-dex-specimen-3d',
    source: 'Generations x Cobblemon conversion pipeline',
    rights: 'pokemon-derived / project pipeline; external distribution required',
  },
};

const POKEAPI_SPRITES_ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const PMD_PORTRAIT_ROOT = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/portrait';

function pmdPortraitUrl(dex: number, variant: PokemonVisualVariant) {
  const padded = String(dex).padStart(4, '0');
  return variant === 'shiny'
    ? `${PMD_PORTRAIT_ROOT}/${padded}/0000/0001/Normal.png`
    : `${PMD_PORTRAIT_ROOT}/${padded}/Normal.png`;
}

export function getPokemonSpeciesVisualAssets(
  dex: number,
  variant: PokemonVisualVariant = 'regular',
): PokemonSpeciesVisualAssets {
  if (variant === 'shiny') {
    return {
      artworkHome: `${POKEAPI_SPRITES_ROOT}/other/home/shiny/${dex}.png`,
      artworkOfficial: `${POKEAPI_SPRITES_ROOT}/other/official-artwork/shiny/${dex}.png`,
      icon: `${POKEAPI_SPRITES_ROOT}/shiny/${dex}.png`,
      portrait: pmdPortraitUrl(dex, variant),
    };
  }
  return {
    artworkHome: `${POKEAPI_SPRITES_ROOT}/other/home/${dex}.png`,
    artworkOfficial: `${POKEAPI_SPRITES_ROOT}/other/official-artwork/${dex}.png`,
    icon: `${POKEAPI_SPRITES_ROOT}/versions/generation-viii/icons/${dex}.png`,
    portrait: pmdPortraitUrl(dex, variant),
  };
}

const ANIMATED_SPRITE_MAX_DEX = 649;

function pixelStillUrl(dex: number, variant: PokemonVisualVariant, facing: PokemonFacing) {
  const back = facing === 'back' ? '/back' : '';
  const shiny = variant === 'shiny' ? '/shiny' : '';
  return `${POKEAPI_SPRITES_ROOT}${back}${shiny}/${dex}.png`;
}

function pixelAnimatedUrl(dex: number, variant: PokemonVisualVariant, facing: PokemonFacing) {
  const back = facing === 'back' ? '/back' : '';
  const shiny = variant === 'shiny' ? '/shiny' : '';
  return `${POKEAPI_SPRITES_ROOT}/versions/generation-v/black-white/animated${back}${shiny}/${dex}.gif`;
}

export function getPokemonImageSources(
  dex: number,
  assetRole: PokemonImageRole,
  variant: PokemonVisualVariant = 'regular',
  formSlug?: string,
  speciesSlug?: string,
  facing: PokemonFacing = 'front',
): readonly PokemonVisualImageSource[] {
  // The Gen I-III catalog names the default form with the same slug as its
  // species (for example species "charizard" + form "charizard"). Only a
  // proven mismatch means this is an alternate form. Missing slugs remain a
  // rollout compatibility path for older Hub payloads and species-only views.
  if (formSlug && speciesSlug && formSlug !== speciesSlug) return [];

  const visual = getPokemonSpeciesVisualAssets(dex, variant);
  const official: PokemonVisualImageSource = {
    role: 'official-artwork',
    provider: 'pokeapi-official-artwork',
    src: visual.artworkOfficial,
  };
  const home: PokemonVisualImageSource = {
    role: 'home-artwork',
    provider: 'pokeapi-home',
    src: visual.artworkHome,
  };
  const icon: PokemonVisualImageSource = {
    role: 'icon',
    provider: variant === 'shiny' ? 'pokeapi-core-sprite' : 'pokeapi-gen8-icon',
    src: visual.icon,
  };
  const portrait: PokemonVisualImageSource = {
    role: 'portrait',
    provider: 'pmdcollab-portrait',
    src: visual.portrait,
  };

  const pixelStill = (face: PokemonFacing): PokemonVisualImageSource => ({
    role: 'pixel',
    provider: 'pokeapi-core-sprite',
    src: pixelStillUrl(dex, variant, face),
  });
  // Back sprites do not exist for every species: fall through to the front one.
  const pixelStills = facing === 'back' ? [pixelStill('back'), pixelStill('front')] : [pixelStill('front')];

  switch (assetRole) {
    case 'official-artwork':
      return [official, home, icon];
    case 'home-artwork':
      return [home, official, icon];
    case 'icon':
      return [icon, home, official];
    case 'portrait':
      // Portraits are a visual language of their own. Never fall through to HOME/artwork,
      // otherwise one shiny can look unrelated to the other five members of the same team.
      return [portrait];
    case 'pixel':
      return [...pixelStills, official];
    case 'pixel-animated': {
      const animated: PokemonVisualImageSource[] =
        dex <= ANIMATED_SPRITE_MAX_DEX
          ? [
              {
                role: 'pixel-animated',
                provider: 'pokeapi-animated-sprite',
                src: pixelAnimatedUrl(dex, variant, facing),
              },
            ]
          : [];
      return [...animated, ...pixelStills, official];
    }
  }
}

export function getPokemon3dAssets(speciesSlug: string): Pokemon3dAssetUrls {
  return {
    manifest: getPokemonAssetUrl(speciesSlug, 'asset.json'),
    asset: (filename: string) => getPokemonAssetUrl(speciesSlug, filename),
  };
}

export function getPokemonTypeIconAsset(type: string) {
  return resolveTypeIconPath(type);
}
