import { describe, expect, it } from 'vitest';
import storePage from '../features/store/ChampionStorePage.tsx?raw';
import chooseMenu from './ChooseMenu.tsx?raw';
import { DESK_QUERY } from './useMediaQuery';
import mediaSource from './useMediaQuery.ts?raw';
import wideSource from './useWideScreen.ts?raw';

// Etapa 8, A22 (e5 code-r3 4): a consulta do computador morava em três lugares e havia um `useMedia` local na loja;
// agora há um só gancho da casca, `useMediaQuery`, e uma só constante.
describe('useMediaQuery: um gancho só para as consultas de mídia (A22)', () => {
  it('a consulta do computador é a da casca (console.css), num lugar só', () => {
    expect(DESK_QUERY).toBe('(min-width: 900px) and (min-height: 520px)');
    expect(mediaSource).toContain('export function useMediaQuery(query: string): boolean');
  });

  it('a loja e o menu de escolha usam o gancho; DESK_MEDIA e o useMedia local não existem mais', () => {
    for (const source of [storePage, chooseMenu]) {
      expect(source).toContain('useMediaQuery(');
      expect(source).not.toContain('DESK_MEDIA');
      expect(source).not.toMatch(/function useMedia\(/);
      expect(source).not.toContain('window.matchMedia');
    }
  });

  // A21 (e6 code-r3 3): o primeiro quadro pergunta à janela pela consulta das telas de verdade, pelo mesmo gancho
  it('o useWideScreen pergunta à janela pelo useMediaQuery', () => {
    expect(wideSource).toContain("from './useMediaQuery'");
    expect(wideSource).toContain('useMediaQuery(WIDE_SCREEN_QUERY)');
    expect(wideSource).not.toContain('window.matchMedia');
  });
});

describe('useMediaQuery: a assinatura é estável (fix 1)', () => {
  it('subscribe vem de um useCallback com a consulta como dependência', () => {
    expect(mediaSource).toMatch(/const subscribe = useCallback\([\s\S]*\[query\],\s*\);/);
    expect(mediaSource).toContain('useSyncExternalStore(\n    subscribe,');
  });
});
