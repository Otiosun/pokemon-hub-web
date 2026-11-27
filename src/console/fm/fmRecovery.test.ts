import { describe, expect, it } from 'vitest';
import { fmRecoveryStep } from './fmRecovery';

const base = { recovery: true, alreadyOpened: false, titleOn: false, menuOpen: false, held: false };

describe('link de recuperação abre a FM', () => {
  it('abre com a recuperação ligada, sem tela-título e com o MENU fechado', () => {
    expect(fmRecoveryStep(base)).toBe('open');
  });

  it('não abre por cima da tela-título (espera ela sair)', () => {
    expect(fmRecoveryStep({ ...base, titleOn: true })).toBe('wait');
  });

  it('não abre de novo na mesma carga (nem sem a recuperação)', () => {
    expect(fmRecoveryStep({ ...base, alreadyOpened: true })).toBe('none');
    expect(fmRecoveryStep({ ...base, recovery: false })).toBe('none');
  });
});

describe('etapa 8, Task 5: o passo do link de recuperação (C32, C33)', () => {
  it('C32: com o MENU já aberto quando a tela-título sai, a recuperação se dá por usada (não abre depois, no B)', () => {
    expect(fmRecoveryStep({ ...base, menuOpen: true })).toBe('consume');
  });

  it('C33: com a troca de tela travada ou a peça andando, espera (abre quando soltar)', () => {
    expect(fmRecoveryStep({ ...base, held: true })).toBe('wait');
    expect(fmRecoveryStep({ ...base, held: true, menuOpen: true })).toBe('wait');
  });
});
