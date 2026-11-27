import { describe, expect, it } from 'vitest';
import { dockedRoom, MIN_SHORT_CEILING_ROOM_PX } from './useConsoleDialog';

// Etapa 8, A1 (e3 L49; motion r6 E, a11y r6): o menu do Time a 320 mostrava 1 opção — o teto da faixa deixava
// 128px. Na tela baixa o teto só vale se couber o título + 1,5 opção + ▼; senão o menu sobe até 4px do alto da tela e
// cobre a faixa inteira (nenhuma fatia dela cortada na borda dele) — nunca o bezel (fica dentro da tela).
describe('dockedRoom: a altura do menu do pé com teto (A1)', () => {
  // a tela do console de 320×568: 203px de altura (topo 112, pé 315), a faixa do Time acaba em 172
  const at320 = { base: 183, viewTop: 112, viewBottom: 315, ceilingBottom: 172 };

  it('sem teto, a altura da doca', () => {
    expect(dockedRoom({ ...at320, ceilingBottom: null, short: true })).toBe(183);
  });

  it('tela baixa sem lugar embaixo da faixa (320): o teto sai, o menu cobre a faixa', () => {
    const under = Math.floor(315 - 8 - (172 + 4));
    expect(under).toBeLessThan(MIN_SHORT_CEILING_ROOM_PX);
    // pé da doca 8px, 4px de folga no alto: 203 − 8 − 4
    expect(dockedRoom({ ...at320, short: true })).toBe(191);
  });

  it('a altura nunca passa da tela', () => {
    expect(dockedRoom({ ...at320, short: true })).toBeLessThanOrEqual(315 - 112 - 8);
  });

  it('tela baixa com lugar (360, deitado): o teto continua valendo', () => {
    expect(
      dockedRoom({ base: 300, viewTop: 0, viewBottom: 320, ceilingBottom: 100, short: true }),
    ).toBe(208);
  });

  it('tela alta: o teto vale como antes (mínimo de 100px)', () => {
    expect(
      dockedRoom({ base: 600, viewTop: 0, viewBottom: 640, ceilingBottom: 100, short: false }),
    ).toBe(528);
    expect(
      dockedRoom({ base: 600, viewTop: 0, viewBottom: 180, ceilingBottom: 100, short: false }),
    ).toBe(100);
  });

  it('o mínimo da tela baixa cabe o título, 1,5 opção de 44px e o ▼', () => {
    expect(MIN_SHORT_CEILING_ROOM_PX).toBeGreaterThanOrEqual(30 + 66 + 20 + 16);
  });
});
