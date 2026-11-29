import { describe, expect, it } from 'vitest';
import { readItemLcd } from './consoleLcd';

function item(attrs: { lcd?: string; lcdTitle?: string; label?: string; text?: string }) {
  return {
    dataset: {
      ...(attrs.lcd !== undefined ? { lcd: attrs.lcd } : {}),
      ...(attrs.lcdTitle !== undefined ? { lcdTitle: attrs.lcdTitle } : {}),
    },
    getAttribute: (name: string) => (name === 'aria-label' ? (attrs.label ?? null) : null),
    textContent: attrs.text ?? null,
  };
}

describe('LCD lê o item com o cursor na hora (C1: nada de cópia congelada)', () => {
  it('usa data-lcd e data-lcd-title', () => {
    expect(readItemLcd(item({ lcd: 'Cores normais.', lcdTitle: 'Nº 001 BULBASAUR' }))).toEqual({
      title: 'Nº 001 BULBASAUR',
      text: 'Cores normais.',
    });
  });

  it('sem data-lcd: aria-label, depois o texto (espaços juntados), no máximo 90 letras', () => {
    expect(readItemLcd(item({ label: 'Abrir registro' }))).toEqual({ text: 'Abrir registro' });
    expect(readItemLcd(item({ text: '  FILTROS \n (2) ' }))).toEqual({ text: 'FILTROS (2)' });
    expect(readItemLcd(item({ text: 'x'.repeat(120) })).text).toHaveLength(90);
  });

  it('o mesmo item lido de novo depois de mudar devolve o texto novo', () => {
    const el = item({ lcd: 'antes' });
    expect(readItemLcd(el).text).toBe('antes');
    el.dataset.lcd = 'depois';
    expect(readItemLcd(el).text).toBe('depois');
  });

  it('título vazio não conta', () => {
    expect(readItemLcd(item({ lcd: 'a', lcdTitle: '' }))).toEqual({ text: 'a' });
  });
});
