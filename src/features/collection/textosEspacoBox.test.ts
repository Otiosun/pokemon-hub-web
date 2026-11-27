import { describe, expect, it } from 'vitest';
import { boxCardLcd, moveOutcomeMessage } from '../../console/screens/collection/boxView';
import boxViewSource from '../../console/screens/collection/boxView.ts?raw';
import collectionPage from './OwnedPokemonCollectionPageReal.tsx?raw';
import detailPage from './OwnedPokemonDetailPageReal.tsx?raw';

/** O código sem comentários: só o que pode chegar à tela ou ao leitor de tela. */
const code = (source: string) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s\/\/ .*$/gm, '');

/** Textos entre aspas/crases e o texto solto do JSX, sem nomes de classe/seletor (`box-slot`, `data-slot`, `slot-1`). */
function visibleTexts(source: string): string[] {
  const clean = code(source);
  const strings = [...clean.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => m[2] ?? '');
  const jsx = [...clean.matchAll(/>([^<>{}]*[A-Za-zÀ-ú][^<>{}]*)</g)].map((m) => m[1] ?? '');
  return [...strings, ...jsx]
    .map((text) => text.replace(/\$\{[^}]*\}/g, ''))
    .map((text) => text.replace(/[\w$-]*(?:-slot|slot-)[\w$-]*/gi, ''));
}

describe('Box e ficha dizem "espaço", não "slot" (varredura, como o Time na Task 7)', () => {
  it('nenhum texto da Box, da ficha nem do boxView.ts tem a palavra slot', () => {
    for (const [name, source] of [
      ['OwnedPokemonCollectionPageReal.tsx', collectionPage],
      ['OwnedPokemonDetailPageReal.tsx', detailPage],
      ['boxView.ts', boxViewSource],
    ] as const) {
      const bad = visibleTexts(source).filter((text) => /\bslot\b/i.test(text));
      expect(bad, name).toEqual([]);
    }
  });
  it('a placa do lugar na ficha (pixel 9px) leva o Ç pelo PlateText', () => {
    const place = detailPage.slice(detailPage.indexOf('<p className="odt-place">'), detailPage.indexOf('</p>', detailPage.indexOf('<p className="odt-place">')));
    expect(place).toContain('<PlateText text={locationLabel} />');
  });
  it('as funções de texto da Box', () => {
    expect(moveOutcomeMessage({ nick: 'Volt', occupant: null, target: { kind: 'TEAM', boxNo: null, slotNo: 6 } })).toBe(
      'Volt foi movido para Time · espaço 6.',
    );
    expect(moveOutcomeMessage({ nick: 'Volt', occupant: null, target: { kind: 'BOX', boxNo: 4, slotNo: 13 } })).toBe(
      'Volt foi movido para Box 4 · espaço 13.',
    );
  });
  it('o LCD da Box com o Pokémon no Time', () => {
    const lcd = boxCardLcd({
      nickname: 'Volt',
      species: 'Pikachu',
      level: 5,
      box: 'Box 1',
      teamSlot: 1,
      shiny: false,
      catalogResolved: false,
    });
    expect(lcd.text).toBe('Nv5 · Time · espaço 1');
  });
});
