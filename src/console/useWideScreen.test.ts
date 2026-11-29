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

  // Etapa 8, A21 (e6 code-r3 3): `(min-width: 520px)` só aproximava a tela de 440px — o celular deitado de 568–777px
  // de largura começava "largo" e virava estreito no 2º quadro. A consulta agora segue os arranjos da casca
  // (console.css), medidos de 1 em 1px: computador; deitado baixo (< 520px de altura) a partir de 786px; o resto a
  // partir de 542px (a largura em que a tela passa de 440px em qualquer altura).
  it('a consulta da janela segue os arranjos da casca (A21)', () => {
    expect(WIDE_SCREEN_QUERY).toBe(
      '(min-width: 900px) and (min-height: 520px), (min-width: 786px) and (max-height: 519px), (min-width: 542px) and (min-height: 520px)',
    );
  });

  it('sem janela (testes e servidor), é estreita', () => {
    expect(initialWideScreen({ screen: null, matches: null })).toBe(false);
  });
});
