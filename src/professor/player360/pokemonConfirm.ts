import type {
  AdminPokemonAction,
  AdminPokemonOperationFields,
} from '../../features/admin/adminPokemonOperationWorkflow';
import { formatNationalDexName } from '../../features/pokedex/nationalDexRuntime';
import type { AdminPlayerPokemon } from '../../player-api/playerPortalAdminPlayersClient';
import type { AdminRewardCatalogForm } from '../../player-api/playerPortalAdminRewardCatalogClient';
import { dexNumber, majorStatusLabel, placementLabel, slugLabel } from '../deskLabels';
import { pointsLabel } from './player360View';

/*
 * Textos da aba Pokémon: nomes, a linha de cada Pokémon e os resumos que a confirmação mostra (no lugar da
 * caixa nativa do navegador que a entrega usava). Tudo em português, sem slug, código ou revisão.
 */

export type SummaryLine = { term: string; value: string };

type Named = { nickname: string | null; speciesSlug: string };

/** Apelido ou a espécie legível. */
export function monName(pokemon: Named): string {
  const nickname = pokemon.nickname?.trim();
  return nickname ? nickname : formatNationalDexName(pokemon.speciesSlug);
}

/** `Folha · Nº 1 · Nv. 11` (o que a escolha do Pokémon e a confirmação mostram). */
export function monLine(pokemon: Named & { nationalDex: number; level: number }): string {
  return `${monName(pokemon)} · ${dexNumber(pokemon.nationalDex)} · Nv. ${pokemon.level}`;
}

function isBaseForm(formSlug: string, speciesSlug: string): boolean {
  return (
    formSlug === speciesSlug || formSlug === 'default' || formSlug === `${speciesSlug}-default`
  );
}

/**
 * O que o OwnedSprite recebe. A camada visual só desenha a forma base quando a forma é a própria espécie; a ficha do
 * ADM pode trazer a forma base como `default` ou `{espécie}-default`, que vira a espécie. Outra forma segue como veio
 * (e o OwnedSprite mostra o "?" de reserva).
 */
export function monSprite(pokemon: AdminPlayerPokemon): {
  dex: number;
  shiny: boolean;
  formSlug: string;
  speciesSlug: string;
} {
  return {
    dex: pokemon.nationalDex,
    shiny: pokemon.shiny,
    formSlug: isBaseForm(pokemon.formSlug, pokemon.speciesSlug)
      ? pokemon.speciesSlug
      : pokemon.formSlug,
    speciesSlug: pokemon.speciesSlug,
  };
}

/** Uma forma do catálogo: `Nº 25 · Pikachu`, e o nome da variante só quando não é a base. */
export function formOptionLabel(form: AdminRewardCatalogForm): string {
  const base = `${dexNumber(form.nationalDex)} · ${form.displayName}`;
  if (isBaseForm(form.formSlug, form.speciesSlug)) return base;
  const prefix = `${form.speciesSlug}-`;
  const variant = form.formSlug.startsWith(prefix)
    ? form.formSlug.slice(prefix.length)
    : form.formSlug;
  return `${base} · ${slugLabel(variant)}`;
}

/** Os gêneros que a entrega oferece (o valor é o de hoje; o texto, o que se lê). */
export const GENDER_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Automático' },
  { value: 'M', label: 'Masculino' },
  { value: 'F', label: 'Feminino' },
  { value: 'GENDERLESS', label: 'Sem gênero' },
];

function genderLine(gender: string): string {
  if (!gender) return 'automático';
  return GENDER_OPTIONS.find((option) => option.value === gender)?.label ?? 'automático';
}

/**
 * O resumo da entrega: as mesmas linhas da caixa nativa de hoje, em português (o motivo, a última linha de hoje,
 * vai na caixa de motivo do próprio diálogo).
 */
export function grantSummary(input: {
  formName: string;
  level: number;
  nickname: string;
  shiny: boolean;
  gender: string;
  natureName: string | null;
  abilityName: string | null;
  destination: string;
}): SummaryLine[] {
  return [
    { term: 'Pokémon', value: input.formName },
    { term: 'Nível', value: String(input.level) },
    { term: 'Apelido', value: input.nickname.trim() || 'sem apelido' },
    { term: 'Shiny', value: input.shiny ? 'sim' : 'não' },
    { term: 'Gênero', value: genderLine(input.gender) },
    { term: 'Natureza', value: input.natureName ?? 'automática' },
    { term: 'Habilidade', value: input.abilityName ?? 'automática' },
    { term: 'Destino', value: input.destination },
  ];
}

const ACTION_LINE: Record<AdminPokemonAction, string> = {
  ROSTER: 'Mover no Time ou na Box',
  PROGRESS: 'Corrigir nível e XP',
  HP: 'Corrigir PS',
  STATUS: 'Corrigir estado',
  ARCHIVE: 'Arquivar',
};

/** Número digitado e já validado, sem zero à esquerda. */
const whole = (value: string) => String(Number(value.trim()));

/** O resumo da manutenção (os campos já passaram pelo `buildAdminPokemonOperation`). */
export function operationSummary(
  action: AdminPokemonAction,
  pokemon: AdminPlayerPokemon,
  fields: AdminPokemonOperationFields,
): SummaryLine[] {
  const lines: SummaryLine[] = [
    { term: 'Pokémon', value: monLine(pokemon) },
    { term: 'Operação', value: ACTION_LINE[action] },
  ];
  if (action === 'ROSTER') {
    const slotNo = Number(fields.slotNo);
    const target =
      fields.placementKind === 'TEAM'
        ? { kind: 'TEAM' as const, boxNo: null, slotNo }
        : { kind: 'BOX' as const, boxNo: Number(fields.boxNo), slotNo };
    lines.push({ term: 'Agora', value: placementLabel(pokemon.placement) });
    lines.push({ term: 'Destino', value: placementLabel(target) });
  } else if (action === 'PROGRESS') {
    lines.push({ term: 'Nível', value: `${pokemon.level} → ${whole(fields.level)}` });
    lines.push({ term: 'XP', value: `${pointsLabel(pokemon.xp)} → ${pointsLabel(fields.xp)}` });
  } else if (action === 'HP') {
    lines.push({ term: 'PS', value: `${pokemon.currentHp} → ${whole(fields.currentHp)}` });
  } else if (action === 'STATUS') {
    lines.push({
      term: 'Estado',
      value: fields.majorStatus ? majorStatusLabel(fields.majorStatus) : 'Sem estado (limpar)',
    });
    if (fields.majorStatus && fields.statusCounter.trim()) {
      lines.push({ term: 'Contador', value: whole(fields.statusCounter) });
    }
  } else {
    lines.push({ term: 'Agora', value: placementLabel(pokemon.placement) });
    lines.push({ term: 'Destino', value: 'Arquivo (sai do Time e da Box)' });
  }
  return lines;
}

/** O título da confirmação: o verbo em placa (maiúsculas); os nomes vão no `operationSubject`. */
export function operationTitle(action: AdminPokemonAction): string {
  if (action === 'ARCHIVE') return 'ARQUIVAR POKéMON';
  if (action === 'ROSTER') return 'MOVER POKéMON';
  return 'CORRIGIR POKéMON';
}

/** A linha abaixo do título: com quem e de quem. */
export function operationSubject(pokemon: Named, playerName: string): string {
  return `${monName(pokemon)} de ${playerName}`;
}

/** O sucesso diz o que aconteceu, com o nome do Pokémon. */
export function operationDoneText(action: AdminPokemonAction, pokemon: Named): string {
  const name = monName(pokemon);
  if (action === 'ARCHIVE') return `Pokémon ${name} arquivado.`;
  if (action === 'ROSTER') return `${name} mudou de lugar.`;
  if (action === 'PROGRESS') return `Nível e XP de ${name} corrigidos.`;
  if (action === 'HP') return `PS de ${name} corrigido.`;
  return `Estado de ${name} corrigido.`;
}

/** Depois de arquivar, a ação volta para a primeira que não arquiva (o próximo Pokémon não fica com ARQUIVAR). */
export function actionAfterSuccess(
  action: AdminPokemonAction,
  available: readonly AdminPokemonAction[],
): AdminPokemonAction {
  if (action !== 'ARCHIVE') return action;
  return available.find((entry) => entry !== 'ARCHIVE') ?? action;
}
