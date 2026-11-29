import type { PlayerPortalProfileCustomization } from '../../../player-api/playerPortalClient';

/**
 * O rascunho do perfil (a mesma lógica da edição de antes, fora do .tsx): os textos como o jogador digita, a idade
 * como texto de até 3 dígitos e a cor. Só vira `PlayerPortalProfileCustomization` ao salvar.
 */
export type ProfileCustomizationDraft = {
  title: string;
  bio: string;
  appearance: string;
  age: string;
  height: string;
  accent: PlayerPortalProfileCustomization['accent'];
};

export const PROFILE_ACCENTS: ReadonlyArray<{
  id: PlayerPortalProfileCustomization['accent'];
  label: string;
}> = [
  { id: 'teal', label: 'VERDE' },
  { id: 'gold', label: 'OURO' },
  { id: 'violet', label: 'VIOLETA' },
  { id: 'crimson', label: 'CARMESIM' },
  { id: 'blue', label: 'AZUL' },
];

/** Os `maxLength` de hoje (a idade é limitada por `sanitizeAge`). */
export const PROFILE_LIMITS = { title: 60, height: 32, appearance: 500, bio: 500 } as const;

export function customizationDraft(
  value: PlayerPortalProfileCustomization,
): ProfileCustomizationDraft {
  return {
    title: value.title ?? '',
    bio: value.bio ?? '',
    appearance: value.appearance ?? '',
    age: value.age === null ? '' : String(value.age),
    height: value.height ?? '',
    accent: value.accent,
  };
}

function nullableTrimmed(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** O que vai ao servidor; `null` = idade inválida (fora de 1–150 ou não inteira). */
export function customizationFromDraft(
  draft: ProfileCustomizationDraft,
): PlayerPortalProfileCustomization | null {
  const rawAge = draft.age.trim();
  const age = rawAge === '' ? null : Number(rawAge);
  if (age !== null && (!Number.isInteger(age) || age < 1 || age > 150)) return null;
  return {
    title: nullableTrimmed(draft.title),
    bio: nullableTrimmed(draft.bio),
    appearance: nullableTrimmed(draft.appearance),
    age,
    height: nullableTrimmed(draft.height),
    accent: draft.accent,
  };
}

/** O campo de idade aceita só dígitos, no máximo 3 (como o `onChange` de antes). */
export function sanitizeAge(raw: string): string {
  return raw.replace(/[^0-9]/g, '').slice(0, 3);
}

export function draftChanged(a: ProfileCustomizationDraft, b: ProfileCustomizationDraft): boolean {
  return (
    a.title !== b.title ||
    a.bio !== b.bio ||
    a.appearance !== b.appearance ||
    a.age !== b.age ||
    a.height !== b.height ||
    a.accent !== b.accent
  );
}

export type ProfileRowId =
  | 'title'
  | 'age'
  | 'height'
  | 'appearance'
  | 'bio'
  | 'accent'
  | 'cover'
  | 'avatar';

/** As linhas da sub-tela PERFIL, na ordem do editor de antes; sem sessão (Zhoulia), só as imagens permitidas. */
export function profileRows(input: {
  canEditCustomization: boolean;
  canEditCover: boolean;
  canEditAvatar: boolean;
}): ProfileRowId[] {
  const rows: ProfileRowId[] = input.canEditCustomization
    ? ['title', 'age', 'height', 'appearance', 'bio', 'accent']
    : [];
  if (input.canEditCover) rows.push('cover');
  if (input.canEditAvatar) rows.push('avatar');
  return rows;
}

const ROW_LABELS: Record<ProfileRowId, string> = {
  title: 'TÍTULO PÚBLICO',
  age: 'IDADE',
  height: 'ALTURA',
  appearance: 'APARÊNCIA ATUAL',
  bio: 'DESCRIÇÃO / BIO',
  accent: 'COR DO PERFIL',
  cover: 'ALTERAR BANNER',
  avatar: 'FOTO DE PERFIL',
};

export function profileRowLabel(row: ProfileRowId): string {
  return ROW_LABELS[row];
}

export function accentLabel(id: PlayerPortalProfileCustomization['accent']): string {
  return PROFILE_ACCENTS.find((accent) => accent.id === id)?.label ?? id;
}

/** O valor atual do rascunho na linha (vazio = —). As linhas de imagem mostram a miniatura, não texto. */
export function profileRowValue(row: ProfileRowId, draft: ProfileCustomizationDraft): string {
  switch (row) {
    case 'accent':
      return accentLabel(draft.accent);
    case 'age':
      return draft.age.trim() ? `${draft.age.trim()} anos` : '—';
    case 'cover':
    case 'avatar':
      return '—';
    default:
      return draft[row].trim() || '—';
  }
}
