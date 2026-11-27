import { describe, expect, it } from 'vitest';
import teamPage from '../team/TeamPage.tsx?raw';
import collectionPage from './OwnedPokemonCollectionPageReal.tsx?raw';

/**
 * O smoke do CI do parceiro (.github/workflows/cleanup-validation.yml) procura um texto no DOM de cada rota
 * (spec 5.8: a marcação nova mantém os textos que os testes pedem). Na Box e no Time ele vive no h1 do leitor de tela.
 */
describe('agulhas do smoke do CI na Box e no Time', () => {
  it('/pokemon tem "Time + Box"', () => {
    expect(collectionPage).toContain('<h1 className="cs-sr">Time + Box</h1>');
  });
  it('/team tem "Meu Time"', () => {
    expect(teamPage).toContain('<h1 className="cs-sr">Meu Time</h1>');
  });
});
