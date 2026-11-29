import type {
  AdminPlayer360,
  AdminPlayerPokemon,
  AdminPlayerSearchItem,
} from '../../player-api/playerPortalAdminPlayersClient';

/** Fichas de mentira para os testes do Player 360 (nunca usadas pelo site). */

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function pokemon(n: number, extra: Partial<AdminPlayerPokemon> = {}): AdminPlayerPokemon {
  return {
    id: uuid(100 + n),
    formSlug: 'bulbasaur-default',
    speciesSlug: 'bulbasaur',
    nationalDex: 1,
    nickname: `Folha ${n}`,
    level: 10 + n,
    xp: '100',
    currentHp: 30,
    gender: null,
    shiny: false,
    status: 'ACTIVE',
    abilitySlug: 'overgrow',
    natureSlug: 'hardy',
    revision: '3',
    placement: { kind: 'TEAM', boxNo: null, slotNo: n },
    ivs: { hp: 1, attack: 1, defense: 1, spAttack: 1, spDefense: 1, speed: 1 },
    moves: [],
    persistentConditions: [],
    ...extra,
  };
}

export const FULL_PLAYER: AdminPlayer360 = {
  player: {
    id: uuid(1),
    status: 'SUSPENDED',
    createdAt: '2026-08-01T12:00:00.000Z',
    updatedAt: '2026-11-01T12:00:00.000Z',
    revision: '7',
  },
  profile: {
    trainerName: 'Aurora Vento',
    originRegionId: 'kanto',
    locale: 'pt-BR',
    revision: '2',
  },
  identities: [],
  onboarding: {
    state: 'COMPLETED',
    completedAt: '2026-08-02T09:05:00.000Z',
    revision: '2',
    contentReleaseId: uuid(2),
    rulesetId: uuid(3),
  },
  progression: { level: 34, insigniaPoints: '12340', revision: '6', unlocks: [] },
  location: { areaId: 'rota-12', enteredAt: '2026-11-01T12:00:00.000Z', revision: '4' },
  wallets: [
    {
      currencyId: uuid(4),
      slug: 'pokedolar',
      displayName: 'Pokédólar',
      amount: '1250',
      revision: '1',
      updatedAt: '2026-11-01T12:00:00.000Z',
    },
  ],
  inventory: [1, 2, 3, 4, 5, 6].map((n) => ({
    itemId: uuid(10 + n),
    slug: n === 1 ? 'poke-ball' : `item-${n}`,
    quantity: String(n * 3),
    revision: '1',
    updatedAt: '2026-11-01T12:00:00.000Z',
  })),
  pokemon: [
    pokemon(1),
    pokemon(2),
    pokemon(3, { nickname: null, placement: { kind: 'BOX', boxNo: 1, slotNo: 1 } }),
    pokemon(4, { shiny: true }),
  ],
  pokedex: { speciesSeen: 3, speciesCaught: 2, entries: [] },
  activeEncounter: null,
  activeBattle: {
    id: uuid(20),
    status: 'ACTIVE',
    battleType: 'PVE',
    encounterId: null,
    turnNumber: 3,
    version: '5',
    createdAt: '2026-11-01T12:00:00.000Z',
    updatedAt: '2026-11-01T12:00:00.000Z',
    endedAt: null,
    participants: [],
  },
  effects: [
    {
      id: uuid(30),
      effectId: uuid(31),
      effectSlug: 'xp-boost-leve',
      playerId: uuid(1),
      pokemonInstanceId: null,
    },
    {
      id: uuid(32),
      effectId: uuid(33),
      effectSlug: 'protecao-de-batalha',
      playerId: null,
      pokemonInstanceId: uuid(101),
    },
  ],
  recentActivity: [
    {
      kind: 'WALLET',
      occurredAt: '2026-11-01T09:05:00.000Z',
      subjectId: null,
      sourceType: 'ADMIN_ADJUSTMENT',
      sourceId: uuid(40),
      reason: 'Reembolso combinado',
      correlationId: uuid(41),
    },
    {
      kind: 'INVENTORY',
      occurredAt: '2026-11-01T10:00:00.000Z',
      subjectId: null,
      sourceType: 'CAPTURE',
      sourceId: uuid(42),
      reason: null,
      correlationId: null,
    },
  ],
  unsupportedSections: [],
};

export const EMPTY_PLAYER: AdminPlayer360 = {
  ...FULL_PLAYER,
  player: { ...FULL_PLAYER.player, id: uuid(5), status: 'ACTIVE' },
  profile: { trainerName: 'Dandara Onix', originRegionId: null, locale: null, revision: null },
  onboarding: {
    state: null,
    completedAt: null,
    revision: null,
    contentReleaseId: null,
    rulesetId: null,
  },
  progression: { level: 8, insigniaPoints: '0', revision: '1', unlocks: [] },
  location: null,
  wallets: [],
  inventory: [],
  pokemon: [],
  pokedex: { speciesSeen: 0, speciesCaught: 0, entries: [] },
  activeEncounter: null,
  activeBattle: null,
  effects: [],
  recentActivity: [],
};

export function searchItem(extra: Partial<AdminPlayerSearchItem> = {}): AdminPlayerSearchItem {
  return {
    playerId: uuid(1),
    status: 'ACTIVE',
    trainerName: 'Aurora Vento',
    originRegionId: 'kanto',
    trainerLevel: 7,
    insigniaPoints: '12340',
    areaId: 'rota-12',
    activeEncounterId: null,
    activeEncounterStatus: null,
    activeBattleId: null,
    activeBattleStatus: null,
    identities: [],
    createdAt: '2026-08-01T12:00:00.000Z',
    ...extra,
  };
}
