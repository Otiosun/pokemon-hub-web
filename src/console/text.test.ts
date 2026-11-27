import { describe, expect, it } from 'vitest';
import storePage from '../features/store/ChampionStorePage.tsx?raw';
import storeDetail from './screens/store/StoreOfferDetail.tsx?raw';
import storeView from './screens/store/storeView.ts?raw';
import { sentenceCase } from './text';

// Etapa 8 (interface da Task 3, usada pela Task 5): a caixa de frase sai da loja para o texto da casca.
describe('sentenceCase em src/console/text.ts', () => {
  it('"MECÂNICA" → "Mecânica", com os acentos do português', () => {
    expect(sentenceCase('MECÂNICA')).toBe('Mecânica');
    expect(sentenceCase('CONTÉM')).toBe('Contém');
    expect(sentenceCase('ÁGUA E FOGO')).toBe('Água e fogo');
    expect(sentenceCase('')).toBe('');
  });

  it('a loja não tem mais a sua cópia: importa a da casca', () => {
    expect(storeView).not.toContain('export function sentenceCase');
    for (const source of [storeView, storeDetail, storePage]) {
      if (!source.includes('sentenceCase')) continue;
      expect(source).toMatch(/import \{[^}]*sentenceCase[^}]*\} from '[./]+(console\/)?text'/);
    }
  });
});
