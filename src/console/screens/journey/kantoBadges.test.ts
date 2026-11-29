import { describe, expect, it } from 'vitest';
import { badgeLayerPath, badgePixels, KANTO_BADGE_PIXELS } from './kantoBadges';

describe('insígnias de Kanto em pixel (G10)', () => {
  it('as 8 insígnias, cada uma 16 × 16, só com contorno, cor, cor escura, brilho e vazio', () => {
    expect(Object.keys(KANTO_BADGE_PIXELS)).toEqual([
      'boulder',
      'cascade',
      'thunder',
      'rainbow',
      'soul',
      'marsh',
      'volcano',
      'earth',
    ]);
    for (const [key, rows] of Object.entries(KANTO_BADGE_PIXELS)) {
      expect(rows, key).toHaveLength(16);
      for (const row of rows) expect(row, key).toMatch(/^[.ofdh]{16}$/);
      // toda insígnia tem contorno ink e brilho
      expect(rows.join(''), key).toContain('o');
      expect(rows.join(''), key).toContain('h');
    }
  });

  it('cada sequência de pixels vira um retângulo de 1px de altura', () => {
    expect(badgeLayerPath(['.oo.', 'o..o'], 'o')).toBe('M1 0h2v1h-2zM0 1h1v1h-1zM3 1h1v1h-1z');
    expect(badgeLayerPath(['....'], 'o')).toBe('');
  });

  it('tracejado: só os pixels de casa par (a insígnia que falta)', () => {
    expect(badgeLayerPath(['oooo', 'oooo'], 'o', true)).toBe(
      'M0 0h1v1h-1zM2 0h1v1h-1zM1 1h1v1h-1zM3 1h1v1h-1z',
    );
  });

  it('insígnia desconhecida usa a forma redonda', () => {
    expect(badgePixels('zephyr')).toBe(KANTO_BADGE_PIXELS.marsh);
  });
});
