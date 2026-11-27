import { describe, expect, it } from 'vitest';
import speciesPage from '../../features/pokedex/PokedexSpeciesPage.tsx?raw';
import { benefitDate, benefitValidity } from './benefits/benefitsView';

/** Números sem zero à esquerda (Global Constraint): dia e hora não ganham "0" na frente; os minutos continuam com 2. */
describe('datas sem zero à esquerda (achado da captura da Task 8)', () => {
  it('Benefícios: "3 de dez. de 2026", não "03 de dez."', () => {
    expect(benefitDate('2026-12-03T12:00:00.000Z')).toBe('3 de dez. de 2026');
    expect(benefitValidity({ grantModel: 'TEMPORARY', expiresAt: '2026-12-03T12:00:00.000Z' } as unknown as Parameters<typeof benefitValidity>[0])).toBe(
      'Até 3 de dez. de 2026',
    );
  });

  it('Pokédex (ficha da espécie): a hora sem zero ("9:00"), com dia numérico e minutos de 2 dígitos', () => {
    const fn = speciesPage.slice(speciesPage.indexOf('function formatTimestamp'), speciesPage.indexOf('function readDexReview'));
    expect(fn).not.toMatch(/dateStyle|timeStyle/);
    expect(fn).toMatch(/day: 'numeric'/);
    expect(fn).toMatch(/hour: 'numeric'/);
    expect(fn).toMatch(/minute: '2-digit'/);
    const sample = new Intl.DateTimeFormat('pt-BR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(new Date('2026-09-01T09:00:00.000Z'));
    expect(sample).toBe('1 de set. de 2026, 9:00');
  });
});
