import { describe, expect, it } from 'vitest';
import shell from './ConsoleShell.tsx?raw';
import { isShortScreen, nextShortMark, SHORT_SCREEN_PX } from './shortScreen';
import dialog from './useConsoleDialog.ts?raw';

// Etapa 8, A10 (e3 L49; code-r4/r5 da e3): com um campo focado a marca `data-short` não troca no meio da digitação
// (o teclado do celular encolhe a tela), mas girar o celular ou fechar o teclado sem tirar o foco remedem.
describe('data-short com um campo focado (A10)', () => {
  const short = SHORT_SCREEN_PX - 1;
  const tall = SHORT_SCREEN_PX + 200;

  it('sem campo focado: vale a medida', () => {
    expect(
      nextShortMark({ height: short, current: false, editableFocused: false, widthChanged: false }),
    ).toBe(true);
    expect(
      nextShortMark({ height: tall, current: true, editableFocused: false, widthChanged: false }),
    ).toBe(false);
  });

  it('o teclado abrindo (só a altura cai) não marca a tela baixa no meio da digitação', () => {
    expect(
      nextShortMark({ height: short, current: false, editableFocused: true, widthChanged: false }),
    ).toBe(false);
  });

  it('o teclado fechando sem blur (a altura volta) tira a marca que não vale mais', () => {
    expect(
      nextShortMark({ height: tall, current: true, editableFocused: true, widthChanged: false }),
    ).toBe(false);
    // a tela que é baixa de verdade (deitado) continua baixa
    expect(
      nextShortMark({ height: short, current: true, editableFocused: true, widthChanged: false }),
    ).toBe(true);
  });

  it('girar o celular (a largura muda) remede mesmo com o campo focado', () => {
    expect(
      nextShortMark({ height: short, current: false, editableFocused: true, widthChanged: true }),
    ).toBe(true);
    expect(
      nextShortMark({ height: tall, current: true, editableFocused: true, widthChanged: true }),
    ).toBe(false);
  });

  it('a regra de altura é a mesma de antes', () => {
    expect(isShortScreen(short)).toBe(true);
    expect(isShortScreen(SHORT_SCREEN_PX)).toBe(false);
    expect(isShortScreen(0)).toBe(false);
  });

  it('a casca ouve o visualViewport (teclado) e o orientationchange, além do ResizeObserver', () => {
    expect(shell).toContain('nextShortMark(');
    expect(shell).toMatch(/visualViewport\?\.addEventListener\('resize'/);
    expect(shell).toMatch(/addEventListener\('orientationchange'/);
    expect(shell).toMatch(/visualViewport\?\.removeEventListener\('resize'/);
    expect(shell).toMatch(/removeEventListener\('orientationchange'/);
  });

  it('o --dialog-room dos diálogos também remede ao girar e ao fechar o teclado', () => {
    expect(dialog).toMatch(/visualViewport\?\.addEventListener\('resize'/);
    expect(dialog).toMatch(/addEventListener\('orientationchange'/);
    expect(dialog).toMatch(/visualViewport\?\.removeEventListener\('resize'/);
    expect(dialog).toMatch(/removeEventListener\('orientationchange'/);
  });
});
