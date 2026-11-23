import { describe, expect, it } from 'vitest';
import {
  cardAriaLabel,
  cardLcd,
  indexHints,
  indexLcdText,
  recordsAnnouncement,
  searchPlaceholder,
} from './pokedexIndexView';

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
      'Abrir registro de Pikachu, número 25, avistado',
    );
    expect(cardAriaLabel({ ...unknown, discovery: 'caught', caughtCount: '1', shiny: true })).toBe(
      'Abrir registro de Pikachu, número 25, capturado, shiny registrado',
    );
    expect(cardAriaLabel({ ...unknown, name: '', discovery: 'seen' })).toBe('Abrir registro de #025, número 25, avistado');
  });
});

describe('LCD do índice com busca ou filtro (R8)', () => {
  const base = { session: 'authenticated', catalogFailed: false, ready: true, seen: 12, caught: 5 } as const;
  it('busca ou filtro ativo: diz quantos resultados', () => {
    expect(indexLcdText({ ...base, filtered: true, results: 3 })).toBe('3 resultados.');
    expect(indexLcdText({ ...base, filtered: true, results: 1 })).toBe('1 resultado.');
    expect(indexLcdText({ ...base, filtered: true, results: 0 })).toBe('Nenhum resultado.');
    expect(indexLcdText({ ...base, filtered: false, results: 3 })).toBe('12 avistados · 5 capturados.');
  });
});

describe('dicas do índice por estado (C5, R8)', () => {
  const keys = (list: ReturnType<typeof indexHints>) => list.map(([key, action]) => `${key} ${action}`);
  it('grade: B segue a profundidade (raiz = START menu)', () => {
    expect(keys(indexHints({ view: 'grid', depth: 1 }))).toEqual(['✚ escolher', 'A abrir', 'B voltar']);
    expect(keys(indexHints({ view: 'grid', depth: 0 }))).toEqual(['✚ escolher', 'A abrir', 'START menu']);
  });
  it('filtros: ◀ ▶ mudar e B ver registros (A mudar só no celular)', () => {
    const hints = indexHints({ view: 'filters', depth: 1 });
    expect(keys(hints)).toEqual(['◀ ▶ mudar', 'B ver registros', 'A mudar']);
    expect(hints[2]?.[2]).toBe('touch');
  });
  it('sem sessão e erros: sem "✚ escolher"', () => {
    expect(keys(indexHints({ view: 'state', depth: 0 }))).toEqual(['START menu']);
    expect(keys(indexHints({ view: 'state', depth: 2 }))).toEqual(['B voltar']);
  });
});

describe('contagem anunciada (A6)', () => {
  it('só "N registros"', () => {
    expect(recordsAnnouncement(386)).toBe('386 registros');
    expect(recordsAnnouncement(1)).toBe('1 registro');
    expect(recordsAnnouncement(0)).toBe('Nenhum registro');
  });
});

describe('estado vazio e busca curta (P9)', () => {
  it('nada achado não promete escolher nem abrir', () => {
    const text = indexHints({ view: 'empty', depth: 1 }).map(([key, action]) => `${key} ${action}`);
    expect(text).toEqual(['B voltar']);
    expect(indexHints({ view: 'empty', depth: 0 }).map(([key]) => key)).toEqual(['START']);
  });
  it('placeholder curto abaixo de 720px de tela', () => {
    expect(searchPlaceholder(719)).toBe('Nome ou nº');
    expect(searchPlaceholder(720)).toBe('Nome ou número');
  });
});
