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

// Todos os fontes do app (sem os testes): quem usa `sentenceCase` importa daqui, nunca de outra tela (C40).
const sources = import.meta.glob(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('C40: sentenceCase mora só em src/console/text.ts', () => {
  it('quem usa importa de console/text; ninguém mais a define nem a reexporta', () => {
    const users = Object.entries(sources).filter(([, source]) => source.includes('sentenceCase'));
    expect(users.length).toBeGreaterThan(1);
    for (const [path, source] of users) {
      if (path === '/src/console/text.ts') continue;
      expect(source, path).not.toMatch(/function sentenceCase|export \{[^}]*sentenceCase/);
      const from = source.match(/import \{[^}]*\bsentenceCase\b[^}]*\} from '([^']+)'/)?.[1] ?? '';
      expect(from, path).toMatch(/(^|\/)console\/text$|^(\.\.\/)+text$|^\.\/text$/);
    }
  });
});
