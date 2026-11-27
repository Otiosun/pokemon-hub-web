import { describe, expect, it } from 'vitest';
import { fmRecoveryOpen } from './fmRecovery';

const base = { recovery: true, alreadyOpened: false, titleOn: false, menuOpen: false };

describe('link de recuperação abre a FM', () => {
  it('abre com a recuperação ligada, sem tela-título e com o MENU fechado', () => {
    expect(fmRecoveryOpen(base)).toBe(true);
  });

  it('não abre por cima da tela-título (espera ela sair)', () => {
    expect(fmRecoveryOpen({ ...base, titleOn: true })).toBe(false);
  });

  it('não abre de novo na mesma carga', () => {
    expect(fmRecoveryOpen({ ...base, alreadyOpened: true })).toBe(false);
  });

  it('não abre com o MENU aberto (nem sem a recuperação)', () => {
    expect(fmRecoveryOpen({ ...base, menuOpen: true })).toBe(false);
    expect(fmRecoveryOpen({ ...base, recovery: false })).toBe(false);
  });
});
