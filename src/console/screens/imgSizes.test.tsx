import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import shareCard from '../../features/journey/ShareTrainerCardV2.tsx?raw';
import { TypeIcon } from '../../visual-assets/TypeIcon';
import visualAssetsCss from '../visual-assets.css?raw';
import ownedSprite from './collection/OwnedSprite.tsx?raw';
import cardArt from './pokedex/CardArt.tsx?raw';
import speciesStage from './pokedex/SpeciesStage.tsx?raw';

/**
 * Todo <img> do console tem width/height (captura da Task 8, img-size). O atributo só dá a proporção antes de
 * carregar: o tamanho à vista continua o do CSS (ou o do encaixe medido, que vem no style).
 */
describe('<img> com width/height (fix round 1 da Task 8)', () => {
  it('ícone de tipo: 20×20, o mesmo do CSS (.pokemon-type-icon)', () => {
    const html = renderToStaticMarkup(<TypeIcon type="Fogo" />);
    expect(html).toMatch(/<img[^>]* width="20"/);
    expect(html).toMatch(/<img[^>]* height="20"/);
  });

  it('sprites do console (Box/Time/Jornada, cartões da Pokédex, palco da ficha) passam 96×96', () => {
    expect(ownedSprite).toContain('width={size ?? 96}');
    expect(ownedSprite).toContain('height={size ?? 96}');
    expect(cardArt).toMatch(/<SpeciesPokemonImage[\s\S]*?width=\{96\}[\s\S]*?height=\{96\}/);
    expect(speciesStage).toMatch(/renderSprite\(\{[\s\S]*?width: 96,[\s\S]*?height: 96,/);
  });

  it('arte do parceiro no Trainer Card passa 512×512 (o CSS estica a 100%)', () => {
    expect(shareCard).toMatch(/assetRole="home-artwork"[\s\S]*?width=\{512\}[\s\S]*?height=\{512\}/);
  });

  it('no console, o sprite sem medida continua no tamanho natural (o atributo não muda o desenho)', () => {
    expect(visualAssetsCss).toMatch(
      /:where\(\.cs-dex \.owned-sprite img, \.cs-dex img\.pds-sprite, \.cs-dex \.pds-evo-card \.pdx-card-sprite\.is-seated img\) \{\s*width: auto;\s*height: auto;\s*\}/,
    );
  });
});
