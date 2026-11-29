import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAYER_PORTAL_PROFILE_CUSTOMIZATION,
  type PlayerPortalProfileCustomization,
} from '../../../player-api/playerPortalClient';
import {
  customizationDraft,
  customizationFromDraft,
  draftChanged,
  PROFILE_ACCENTS,
  PROFILE_LIMITS,
  profileRowLabel,
  profileRows,
  profileRowValue,
  sanitizeAge,
} from './profileDraft';

const saved: PlayerPortalProfileCustomization = {
  title: 'Explorador de Zhoulia',
  bio: 'Treinador curioso.',
  appearance: null,
  age: 19,
  height: '1,80 m',
  accent: 'gold',
};

const draftOf = (over: Partial<ReturnType<typeof customizationDraft>> = {}) => ({
  ...customizationDraft(saved),
  ...over,
});

describe('customizationFromDraft (mesma regra de antes)', () => {
  it('idade vazia vira null; 1–150 inteira passa; 0 e 151 recusam', () => {
    expect(customizationFromDraft(draftOf({ age: '' }))?.age).toBeNull();
    expect(customizationFromDraft(draftOf({ age: '   ' }))?.age).toBeNull();
    expect(customizationFromDraft(draftOf({ age: '0' }))).toBeNull();
    expect(customizationFromDraft(draftOf({ age: '151' }))).toBeNull();
    expect(customizationFromDraft(draftOf({ age: '150' }))?.age).toBe(150);
    expect(customizationFromDraft(draftOf({ age: '1' }))?.age).toBe(1);
    expect(customizationFromDraft(draftOf({ age: '12a' }))).toBeNull();
  });

  it('texto só com espaços vira null; o resto sai sem as bordas', () => {
    const out = customizationFromDraft(
      draftOf({ title: '   ', bio: '  oi  ', appearance: '\n', height: ' ' }),
    );
    expect(out).toEqual({
      title: null,
      bio: 'oi',
      appearance: null,
      age: 19,
      height: null,
      accent: 'gold',
    });
  });

  it('ida e volta mantém o salvo', () => {
    expect(customizationFromDraft(customizationDraft(saved))).toEqual(saved);
  });
});

describe('sanitizeAge', () => {
  it('só dígitos, no máximo 3', () => {
    expect(sanitizeAge('12a3')).toBe('123');
    expect(sanitizeAge('1234')).toBe('123');
    expect(sanitizeAge('-5')).toBe('5');
    expect(sanitizeAge('')).toBe('');
  });
});

describe('draftChanged', () => {
  it('falso para o mesmo salvo lido duas vezes; verdadeiro com qualquer campo ou cor diferente', () => {
    expect(draftChanged(customizationDraft(saved), customizationDraft(saved))).toBe(false);
    expect(
      draftChanged(
        customizationDraft(DEFAULT_PLAYER_PORTAL_PROFILE_CUSTOMIZATION),
        customizationDraft(DEFAULT_PLAYER_PORTAL_PROFILE_CUSTOMIZATION),
      ),
    ).toBe(false);
    expect(draftChanged(customizationDraft(saved), draftOf({ title: 'Outro' }))).toBe(true);
    expect(draftChanged(customizationDraft(saved), draftOf({ accent: 'blue' }))).toBe(true);
    expect(draftChanged(customizationDraft(saved), draftOf({ age: '' }))).toBe(true);
  });
});

describe('linhas da edição', () => {
  it('sem personalização (Zhoulia sem sessão): só banner e foto', () => {
    expect(
      profileRows({ canEditCustomization: false, canEditCover: true, canEditAvatar: true }),
    ).toEqual(['cover', 'avatar']);
    expect(
      profileRows({ canEditCustomization: false, canEditCover: false, canEditAvatar: true }),
    ).toEqual(['avatar']);
  });

  it('com sessão: os textos, a cor, o banner e a foto, nessa ordem', () => {
    expect(
      profileRows({ canEditCustomization: true, canEditCover: true, canEditAvatar: true }),
    ).toEqual(['title', 'age', 'height', 'appearance', 'bio', 'accent', 'cover', 'avatar']);
  });

  it('rótulos e valores de hoje; vazio vira —', () => {
    expect(profileRowLabel('title')).toBe('TÍTULO PÚBLICO');
    expect(profileRowLabel('bio')).toBe('DESCRIÇÃO / BIO');
    expect(profileRowLabel('cover')).toBe('ALTERAR BANNER');
    expect(profileRowLabel('avatar')).toBe('FOTO DE PERFIL');
    expect(profileRowValue('title', draftOf({ title: '  ' }))).toBe('—');
    expect(profileRowValue('age', draftOf({ age: '19' }))).toBe('19 anos');
    expect(profileRowValue('accent', draftOf({ accent: 'crimson' }))).toBe('CARMESIM');
  });

  it('cores e limites de hoje', () => {
    expect(PROFILE_ACCENTS.map((a) => a.label)).toEqual([
      'VERDE',
      'OURO',
      'VIOLETA',
      'CARMESIM',
      'AZUL',
    ]);
    expect(PROFILE_ACCENTS.map((a) => a.id)).toEqual(['teal', 'gold', 'violet', 'crimson', 'blue']);
    expect(PROFILE_LIMITS).toEqual({ title: 60, height: 32, appearance: 500, bio: 500 });
  });
});
