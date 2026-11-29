import { describe, expect, it } from 'vitest';
import navigation from '../components/HubNavigation.tsx?raw';

// Etapa 8, A24 (e7 L91, L102): todo <img> das telas do console e do menu tem width e height — o navegador reserva o
// lugar antes da imagem chegar (nada pula). O tamanho desenhado continua sendo o do CSS.
const sources = import.meta.glob(['./**/*.tsx', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function imgTags(source: string): string[] {
  // a tag JSX inteira, até o fim dela (`/>` ou `>` fora de chaves)
  return Array.from(source.matchAll(/<img\s[\s\S]*?\/>/g), (match) => match[0]);
}

describe('imagens com width e height (A24)', () => {
  it('as telas do console foram lidas', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(30);
  });

  it('todo <img> em src/console/**/*.tsx e no HubNavigation.tsx tem width= e height=', () => {
    const missing: string[] = [];
    for (const [file, source] of [
      ...Object.entries(sources),
      ['HubNavigation.tsx', navigation] as const,
    ]) {
      for (const tag of imgTags(source)) {
        if (!/\swidth=/.test(tag) || !/\sheight=/.test(tag))
          missing.push(`${file}: ${tag.replace(/\s+/g, ' ').slice(0, 90)}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
