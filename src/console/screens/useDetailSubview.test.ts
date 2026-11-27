import { describe, expect, it } from 'vitest';
import { subviewKeyAfterLoad } from './useDetailSubview';

describe('useDetailSubview (B9, B10): o detalhe aberto da Bolsa e dos Benefícios', () => {
  it('B10: a lista recarregou indisponível (ou sem sessão): a chave aberta zera', () => {
    expect(subviewKeyAfterLoad('potion', 'unavailable')).toBeNull();
    expect(subviewKeyAfterLoad('potion', 'unauthenticated')).toBeNull();
  });

  it('carregando ou com a lista: a chave fica (o sumiço do item é com a página, que dá o recado)', () => {
    expect(subviewKeyAfterLoad('potion', 'authenticated')).toBe('potion');
    expect(subviewKeyAfterLoad('potion', 'loading')).toBe('potion');
    expect(subviewKeyAfterLoad(null, 'unavailable')).toBeNull();
  });
});
