import { describe, expect, it } from 'vitest';
import { TITLE_SEEN_KEY, shouldShowTitle } from './titleGate';

describe('shouldShowTitle', () => {
  it('mostra na raiz e na jornada', () => {
    expect(shouldShowTitle({ pathname: '/jornada', hash: '', alreadySeen: false })).toBe(true);
    expect(shouldShowTitle({ pathname: '/jornada/', hash: '', alreadySeen: false })).toBe(true);
    expect(shouldShowTitle({ pathname: '/', hash: '', alreadySeen: false })).toBe(true);
  });
  it('não mostra se já viu', () => {
    expect(shouldShowTitle({ pathname: '/jornada', hash: '', alreadySeen: true })).toBe(false);
  });
  it('não mostra com hub_ticket (link do WhatsApp)', () => {
    expect(shouldShowTitle({ pathname: '/jornada', hash: '#hub_ticket=abc', alreadySeen: false })).toBe(false);
  });
  it('não mostra em outras rotas', () => {
    expect(shouldShowTitle({ pathname: '/pokemon/123', hash: '', alreadySeen: false })).toBe(false);
    expect(shouldShowTitle({ pathname: '/admin', hash: '', alreadySeen: false })).toBe(false);
  });
  it('expõe a chave de armazenamento', () => {
    expect(TITLE_SEEN_KEY).toBe('pokemon-beyond:title-seen');
  });
});
