import { describe, expect, it } from 'vitest';
import { cardAriaLabel, cardLcd, indexLcdText } from './pokedexIndexView';

describe('texto do LCD do índice segue o estado da tela', () => {
  const base = { session: 'authenticated', catalogFailed: false, ready: true, seen: 12, caught: 5 } as const;
  it('pronto mostra o progresso', () => {
    expect(indexLcdText(base)).toBe('12 avistados · 5 capturados.');
  });
  it('carregando abre o registro', () => {
    expect(indexLcdText({ ...base, ready: false })).toBe('Abrindo o seu registro.');
    expect(indexLcdText({ ...base, session: 'loading', ready: false })).toBe('Abrindo o seu registro.');
  });
  it('sem sessão, indisponível e catálogo com falha dizem o próprio estado', () => {
    expect(indexLcdText({ ...base, session: 'unauthenticated', ready: false })).toBe(
      'Abra o seu Hub pelo WhatsApp.',
    );
    expect(indexLcdText({ ...base, session: 'unavailable', ready: false })).toBe(
      'Não foi possível carregar seu registro.',
    );
    expect(indexLcdText({ ...base, catalogFailed: true, ready: false })).toBe(
      'Não foi possível abrir a Pokédex.',
    );
  });
});

const unknown = {
  dex: 25,
  name: 'Pikachu',
  discovery: 'unknown',
  seenCount: '0',
  caughtCount: '0',
  shiny: false,
} as const;

describe('rótulos do índice da Pokédex', () => {
  it('desconhecido nunca revela o nome (LCD)', () => {
    expect(cardLcd(unknown)).toEqual({ title: 'Nº 025 ???', text: 'Ainda não encontrado.' });
    expect(JSON.stringify(cardLcd(unknown))).not.toContain('Pikachu');
    expect(JSON.stringify(cardLcd({ ...unknown, shiny: true }))).not.toContain('shiny');
  });

  it('avistado e capturado contam avistamentos e capturas', () => {
    expect(cardLcd({ ...unknown, discovery: 'seen', seenCount: '3' })).toEqual({
      title: 'Nº 025 PIKACHU',
      text: '3 avistamentos · nenhuma captura',
    });
    expect(cardLcd({ ...unknown, discovery: 'seen', seenCount: '1' }).text).toBe(
      '1 avistamento · nenhuma captura',
    );
    expect(cardLcd({ ...unknown, discovery: 'caught', seenCount: '3', caughtCount: '1' }).text).toBe(
      '3 avistamentos · 1 captura',
    );
    expect(cardLcd({ ...unknown, discovery: 'caught', seenCount: '3', caughtCount: '2' }).text).toBe(
      '3 avistamentos · 2 capturas',
    );
    expect(
      cardLcd({ dex: 25, name: 'Pikachu', discovery: 'caught', seenCount: '3', caughtCount: '1', shiny: true }).text,
    ).toBe('3 avistamentos · 1 captura · ✦ shiny');
  });

  it('descoberto sem nome no catálogo mostra só o número', () => {
    expect(cardLcd({ ...unknown, name: '', discovery: 'seen', seenCount: '2' }).title).toBe('Nº 025');
  });

  it('aria-label igual ao da página antiga', () => {
    expect(
      cardAriaLabel({ dex: 7, name: '', discovery: 'unknown', seenCount: '0', caughtCount: '0', shiny: false }),
    ).toBe('Abrir registro desconhecido número 7');
    expect(cardAriaLabel({ ...unknown, shiny: true })).not.toContain('Pikachu');
    expect(cardAriaLabel({ ...unknown, discovery: 'seen', seenCount: '1' })).toBe(
      'Abrir registro de Pikachu, número 25',
    );
    expect(cardAriaLabel({ ...unknown, discovery: 'caught', caughtCount: '1', shiny: true })).toBe(
      'Abrir registro de Pikachu, número 25, shiny registrado',
    );
    expect(cardAriaLabel({ ...unknown, name: '', discovery: 'seen' })).toBe('Abrir registro de #025, número 25');
  });
});
