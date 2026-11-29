import type {
  AdminPlayer360,
  AdminPlayerSearchItem,
} from '../../player-api/playerPortalAdminPlayersClient';
import {
  activityLine,
  battleTypeLabel,
  deskDate,
  effectLabel,
  liveStateLabel,
  playerStatusLabel,
  slugLabel,
  speciesLabel,
} from '../deskLabels';
import { deskTrainerName } from '../ProfessorDesk';

export type Player360Tab = 'perfil' | 'carteira' | 'inventario' | 'pokemon' | 'batalha' | 'reparos';

/** As abas da ficha, na ordem (DA §5 "Player 360"). `POKéMON` mantém o é minúsculo aprovado. */
export const PLAYER360_TABS: readonly { id: Player360Tab; label: string }[] = [
  { id: 'perfil', label: 'PERFIL' },
  { id: 'carteira', label: 'CARTEIRA' },
  { id: 'inventario', label: 'INVENTÁRIO' },
  { id: 'pokemon', label: 'POKéMON' },
  { id: 'batalha', label: 'BATALHA' },
  { id: 'reparos', label: 'REPAROS' },
];

/** Selos das abas: quantos Pokémon e itens há, e AO VIVO só com batalha ou encontro em andamento. */
export function tabBadges(player: AdminPlayer360): Partial<Record<Player360Tab, string>> {
  const badges: Partial<Record<Player360Tab, string>> = {};
  if (player.pokemon.length > 0) badges.pokemon = String(player.pokemon.length);
  if (player.inventory.length > 0) badges.inventario = String(player.inventory.length);
  if (player.activeBattle || player.activeEncounter) badges.batalha = 'AO VIVO';
  return badges;
}

/** Pontos (texto inteiro do servidor) com milhar; o que não for número vira traço. */
export function pointsLabel(raw: string): string {
  const clean = raw.trim();
  if (!/^-?\d+$/.test(clean)) return '—';
  return BigInt(clean).toLocaleString('pt-BR');
}

/** Uma linha da lista de jogadores: tudo em texto humano. */
export function playerRow(p: AdminPlayerSearchItem): {
  name: string;
  status: string;
  level: string;
  points: string;
  live: string;
} {
  return {
    name: deskTrainerName(p.trainerName),
    status: playerStatusLabel(p.status),
    level: String(p.trainerLevel),
    points: pointsLabel(p.insigniaPoints),
    live: liveStateLabel(
      p.activeBattleId ? { status: p.activeBattleStatus ?? '' } : null,
      p.activeEncounterId ? { status: p.activeEncounterStatus ?? '' } : null,
    ),
  };
}

/** Tom da situação: ativo normal, suspenso em atenção, o resto apagado. */
export function statusTone(status: string): 'normal' | 'attention' | 'muted' {
  if (status === 'ACTIVE') return 'normal';
  if (status === 'SUSPENDED') return 'attention';
  return 'muted';
}

const LOCALES: Record<string, string> = {
  'pt-BR': 'Português do Brasil',
  pt: 'Português',
  'pt-PT': 'Português de Portugal',
  en: 'Inglês',
  'en-US': 'Inglês',
  es: 'Espanhol',
};

export function localeLabel(locale: string | null): string {
  if (locale === null || locale.trim() === '') return '—';
  return LOCALES[locale.trim()] ?? 'Outro idioma';
}

const ONBOARDING: Record<string, string> = {
  COMPLETED: 'Concluído',
  IN_PROGRESS: 'Em andamento',
  STARTED: 'Em andamento',
};

export function onboardingLabel(state: string | null): string {
  if (state === null || state.trim() === '') return 'Não começou';
  return ONBOARDING[state] ?? 'Outro estado';
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export type Stat = { term: string; value: string; note: string };

/** Os 4 quadros do herói: Nível, Local, Pokédex e Agora. */
export function heroStats(player: AdminPlayer360): Stat[] {
  const points = pointsLabel(player.progression.insigniaPoints);
  const battle = player.activeBattle;
  const encounter = player.activeEncounter;
  return [
    {
      term: 'Nível',
      value: String(player.progression.level),
      note: `${points} ${points === '1' ? 'ponto' : 'pontos'}`,
    },
    {
      term: 'Local',
      value: player.location ? slugLabel(player.location.areaId) : 'Sem local',
      note: player.location ? 'Posição atual' : 'Sem posição atual',
    },
    {
      term: 'Pokédex',
      value: plural(player.pokedex.speciesCaught, 'capturado', 'capturados'),
      note: plural(player.pokedex.speciesSeen, 'visto', 'vistos'),
    },
    {
      term: 'Agora',
      value: liveStateLabel(battle, encounter),
      note: battle
        ? battleTypeLabel(battle.battleType)
        : encounter
          ? 'Encontro em andamento'
          : 'Sem batalha nem encontro',
    },
  ];
}

const dash = (value: string | null | undefined) => (value?.trim() ? value.trim() : '—');

/** Perfil e onboarding com rótulos humanos. */
export function profileLines(player: AdminPlayer360): { term: string; value: string }[] {
  const region = player.profile.originRegionId;
  const completed = player.onboarding.completedAt;
  return [
    { term: 'Treinador', value: dash(player.profile.trainerName) },
    { term: 'Idioma', value: localeLabel(player.profile.locale) },
    { term: 'Região de origem', value: region?.trim() ? slugLabel(region) : '—' },
    { term: 'Cadastro', value: onboardingLabel(player.onboarding.state) },
    { term: 'Concluído em', value: completed ? deskDate(completed) : '—' },
  ];
}

/** Nome de um Pokémon da ficha: apelido ou a espécie em texto humano. */
export function pokemonName(pokemon: { nickname: string | null; speciesSlug: string }): string {
  return pokemon.nickname?.trim() ? pokemon.nickname : speciesLabel(pokemon.speciesSlug);
}

/** Efeitos ativos: nome humano e em quem está (o treinador ou um Pokémon da ficha). */
export function effectEntries(player: AdminPlayer360): { key: string; name: string; on: string }[] {
  return player.effects.map((effect, index) => {
    const target = effect.pokemonInstanceId
      ? player.pokemon.find((entry) => entry.id === effect.pokemonInstanceId)
      : undefined;
    return {
      key: `${index}`,
      name: effectLabel(effect.effectSlug),
      on: effect.pokemonInstanceId
        ? target
          ? `Em ${pokemonName(target)}`
          : 'Em um Pokémon'
        : 'No treinador',
    };
  });
}

/** Atividade recente: o que houve, o motivo e quando (nunca o `sourceId`). */
export function activityEntries(
  player: AdminPlayer360,
): { key: string; what: string; why: string; when: string }[] {
  return player.recentActivity.map((activity, index) => {
    const line = activityLine(activity);
    return { key: `${index}`, what: line.what, why: line.why, when: deskDate(activity.occurredAt) };
  });
}
