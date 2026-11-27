import { describe, expect, it } from 'vitest';
import { initialWideScreen, WIDE_SCREEN_PX, WIDE_SCREEN_QUERY } from './useWideScreen';

// Portão r2 da etapa 6 (M2): o 1º quadro já sabe se a tela é larga — no pc a barra não pisca "PÁG. 3/12" → nome.
describe('initialWideScreen: o valor certo já no primeiro quadro', () => {
  it('com a tela do console montada, mede a largura dela', () => {
    const screen = (width: number) => ({ clientWidth: width });
    expect(initialWideScreen({ screen: screen(WIDE_SCREEN_PX), matches: () => false })).toBe(true);
    expect(initialWideScreen({ screen: screen(WIDE_SCREEN_PX - 1), matches: () => true })).toBe(
      false,
    );
  });

  it('sem a tela ainda (a 1ª montagem), pergunta à janela pela mesma faixa', () => {
    const asked: string[] = [];
    const matches = (query: string) => {
      asked.push(query);
      return true;
    };
    expect(initialWideScreen({ screen: null, matches })).toBe(true);
    expect(asked).toEqual([WIDE_SCREEN_QUERY]);
    expect(initialWideScreen({ screen: null, matches: () => false })).toBe(false);
  });

  it('sem janela (testes e servidor), é estreita', () => {
    expect(initialWideScreen({ screen: null, matches: null })).toBe(false);
  });
});
