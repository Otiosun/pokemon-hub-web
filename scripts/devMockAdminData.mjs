/**
 * Dados e regras do ADM falso, SÓ para desenvolvimento (etapa 7).
 *
 * Tudo é fictício (nomes inventados, UUIDs fabricados). Cada resposta tem o formato que os
 * clients de verdade (`src/player-api/*Admin*Client.ts`, `manualPremium*`, ...) aceitam.
 * Nada é gravado: todo pedido que não é GET recebe 503 e é contado como `write`; a única
 * exceção é a prévia de lote (`POST /operations` com `operationType: 'batch.preview'`).
 *
 * Como escolher a sessão (para a captura):
 *   POST /__mock/admin?as=owner|staff|reader|not-admin|unauthenticated|unavailable
 *        &players=5|50   (quantos jogadores existem; padrão 5)
 *        &audit=40|100   (quantos registros de auditoria; padrão 40)
 *   ou MOCK_ADMIN_SCENARIO=staff ao subir `node scripts/dev-mock-portal.mjs`.
 * Capacidade parcial = `staff` (sem owner, sem team) e `reader` (só player.read).
 */

export const ADMIN_SCENARIOS = [
  'owner',
  'staff',
  'reader',
  'not-admin',
  'unauthenticated',
  'unavailable',
];

/** Todas as capacidades (chave → faixa de risco). */
const CAPABILITY_CATALOG = [
  ['player.read', 0],
  ['player.read_sensitive', 1],
  ['player.access.suspend', 3],
  ['player.access.restore', 3],
  ['player.location.correct', 2],
  ['player.registration.read', 1],
  ['player.registration.approve', 2],
  ['player.registration.reject', 2],
  ['player.registration.request_changes', 2],
  ['player.registration.reopen', 2],
  ['progression.adjust', 2],
  ['progression.trainer.adjust', 2],
  ['wallet.adjust', 2],
  ['inventory.adjust', 2],
  ['inventory.read', 0],
  ['economy.read', 0],
  ['pokedex.read', 0],
  ['pokedex.seen.grant', 2],
  ['pokedex.correct', 2],
  ['pokemon.create', 2],
  ['pokemon.edit.basic', 2],
  ['pokemon.edit.mechanics', 2],
  ['pokemon.training.edit', 2],
  ['pokemon.roster.manage', 2],
  ['pokemon.roster.move', 1],
  ['pokemon.moves.edit', 2],
  ['pokemon.hp.correct', 2],
  ['pokemon.status.correct', 2],
  ['pokemon.progress.correct', 2],
  ['pokemon.ability.edit', 2],
  ['pokemon.archive', 3],
  ['pokemon.archive_remove', 3],
  ['pokemon.effect.apply', 2],
  ['pokemon.effect.remove', 2],
  ['battle.force_cancel', 3],
  ['battle.correct_state', 3],
  ['encounter.close', 2],
  ['encounter.force_close', 3],
  ['encounter.support', 1],
  ['content.draft.edit', 2],
  ['content.draft.create', 2],
  ['content.draft.replace', 2],
  ['content.draft.deactivate', 2],
  ['content.validate', 2],
  ['content.publish', 3],
  ['content.release.validate', 2],
  ['content.release.publish', 3],
  ['content.rollback_release', 4],
  ['batch.preview', 1],
  ['batch.execute.low_risk', 2],
  ['audit.read', 1],
  ['community.group.manage', 2],
  ['admin.role.assign', 4],
  ['central.view', 0],
];

const ALL_CAPABILITIES = CAPABILITY_CATALOG.map(([key]) => key);

const STAFF_CAPABILITIES = [
  'player.read',
  'pokemon.create',
  'audit.read',
  'batch.preview',
  'batch.execute.low_risk',
  'progression.adjust',
];

const READER_CAPABILITIES = ['player.read'];

/** UUID v4 válido e determinístico: prefixo de 2 letras hex + número. */
function uid(prefix, n) {
  return `${prefix}000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

const PRINCIPAL_OWNER = uid('b0', 1);
const PRINCIPAL_STAFF = uid('b0', 2);
const PRINCIPAL_STAFF_2 = uid('b0', 3);

const iso = (now, offsetMs) => new Date(now - offsetMs).toISOString();
const HOUR = 3_600_000;
const DAY = 86_400_000;

const LONG_NAME = 'PtolomeuAmbrosioCassiopeiaDalmacioEvaristo'.slice(0, 40);

/** Texto de 2000 letras: metade com espaços, metade sem nenhuma quebra. */
function longReason() {
  const spaced = 'Correcao combinada com a equipe depois de revisar o caso ';
  const head = spaced.repeat(30).slice(0, 1000);
  const tail = 'abcdefghij'.repeat(100);
  return head + tail;
}

// ---------------------------------------------------------------- jogadores

const NAMED_PLAYERS = [
  {
    name: 'Aurora Vento',
    status: 'ACTIVE',
    level: 34,
    areaId: 'rota-12',
    encounter: null,
    battle: { status: 'ACTIVE', type: 'PVE' },
  },
  {
    name: 'Caio Brisa',
    status: 'ACTIVE',
    level: 21,
    areaId: 'floresta-musgo',
    encounter: { status: 'IN_PROGRESS' },
    battle: null,
  },
  {
    name: LONG_NAME,
    status: 'ACTIVE',
    level: 12,
    areaId: 'cidade-azul',
    encounter: null,
    battle: null,
  },
  {
    name: 'Dandara Onix',
    status: 'SUSPENDED',
    level: 8,
    areaId: null,
    encounter: null,
    battle: null,
  },
  // trainerName nulo + status de encontro que o site não conhece
  {
    name: null,
    status: 'ARCHIVED',
    level: 1,
    areaId: null,
    encounter: { status: 'WAITING_FOR_MOON' },
    battle: null,
  },
];

const EXTRA_FIRST = [
  'Elisa',
  'Fabio',
  'Gaia',
  'Hugo',
  'Iris',
  'Jonas',
  'Lia',
  'Miro',
  'Nina',
  'Otto',
];
const EXTRA_LAST = [
  'Mares',
  'Cobre',
  'Alvorada',
  'Trilha',
  'Pinheiro',
  'Bruma',
  'Serra',
  'Folha',
  'Rio',
];

function buildPlayers(count) {
  const list = [];
  for (let i = 0; i < count; i += 1) {
    const named = NAMED_PLAYERS[i];
    if (named) {
      list.push({ index: i, ...named });
      continue;
    }
    const k = i - NAMED_PLAYERS.length;
    list.push({
      index: i,
      name: `${EXTRA_FIRST[k % EXTRA_FIRST.length]} ${EXTRA_LAST[k % EXTRA_LAST.length]} ${i + 1}`,
      status: 'ACTIVE',
      level: 5 + (k % 40),
      areaId: 'cidade-azul',
      encounter: null,
      battle: null,
    });
  }
  return list;
}

const playerId = (index) => uid('a1', index + 1);

function identitiesFor(index, now) {
  return [
    {
      provider: 'discord',
      externalId: `mock-ext-${String(index + 1).padStart(3, '0')}`,
      status: 'ACTIVE',
      createdAt: iso(now, 90 * DAY),
      revokedAt: null,
    },
  ];
}

function searchItem(p, now) {
  return {
    playerId: playerId(p.index),
    status: p.status,
    trainerName: p.name,
    originRegionId: p.index === 4 ? null : 'kanto',
    trainerLevel: p.level,
    insigniaPoints: String(p.level * 10),
    areaId: p.areaId,
    activeEncounterId: p.encounter ? uid('e1', p.index + 1) : null,
    activeEncounterStatus: p.encounter ? p.encounter.status : null,
    activeBattleId: p.battle ? uid('f1', p.index + 1) : null,
    activeBattleStatus: p.battle ? p.battle.status : null,
    identities: identitiesFor(p.index, now),
    createdAt: iso(now, 90 * DAY),
  };
}

// ----------------------------------------------------------------- catálogo

const ITEMS = [
  ['pocao', 'Poção', 'MEDICINE'],
  ['super-pocao', 'Super Poção', 'MEDICINE'],
  ['pokebola', 'Pokébola', 'BALL'],
  ['grande-bola', 'Grande Bola', 'BALL'],
  ['bola-mestre', 'Bola Mestra', 'BALL'],
  ['rare-candy', 'Doce Raro', 'TRAINING'],
].map(([slug, displayName, itemKind], i) => ({
  itemId: uid('c1', i + 1),
  slug,
  displayName,
  itemKind,
}));

const CURRENCIES = [
  ['moedas', 'Moedas', false],
  ['fichas', 'Fichas', false],
  ['pontos-de-batalha', 'Pontos de Batalha', false],
].map(([slug, displayName, allowsNegative], i) => ({
  currencyId: uid('c2', i + 1),
  slug,
  displayName,
  allowsNegative,
}));

const SPECIES = [
  ['bulbasaur', 'Bulbasaur', 1],
  ['charmander', 'Charmander', 4],
  ['squirtle', 'Squirtle', 7],
  ['pikachu', 'Pikachu', 25],
  ['eevee', 'Eevee', 133],
  ['mewtwo', 'Mewtwo', 150],
].map(([slug, displayName, nationalDex], i) => ({
  speciesId: uid('c3', i + 1),
  nationalDex,
  slug,
  displayName,
}));

const ABILITIES = [
  { abilityId: uid('c4', 1), slug: 'overgrow' },
  { abilityId: uid('c4', 2), slug: 'blaze' },
  { abilityId: uid('c4', 3), slug: 'torrent' },
];

const NATURES = [
  { natureId: uid('c5', 1), slug: 'hardy' },
  { natureId: uid('c5', 2), slug: 'timid' },
  { natureId: uid('c5', 3), slug: 'adamant' },
];

const FORMS = SPECIES.map((s, i) => ({
  formId: uid('c6', i + 1),
  speciesId: s.speciesId,
  nationalDex: s.nationalDex,
  speciesSlug: s.slug,
  formSlug: `${s.slug}-default`,
  displayName: s.displayName,
  abilityIds: [ABILITIES[i % ABILITIES.length].abilityId],
}));

const EFFECTS = [
  { effectId: uid('c7', 1), slug: 'xp-boost-leve', scope: 'PLAYER' },
  { effectId: uid('c7', 2), slug: 'protecao-de-batalha', scope: 'POKEMON' },
  { effectId: uid('c7', 3), slug: 'efeito-desconhecido-9', scope: 'AREA' },
];

function releases(now) {
  return [
    {
      releaseId: uid('c8', 1),
      releaseNo: '3',
      name: 'Atualizacao de inverno',
      status: 'DRAFT',
      revision: '2',
      parentReleaseId: uid('c8', 2),
      defaultRulesetId: uid('c9', 1),
      active: false,
      createdAt: iso(now, 2 * DAY),
      publishedAt: null,
    },
    {
      releaseId: uid('c8', 3),
      releaseNo: '2',
      name: 'Atualizacao de outono',
      status: 'VALIDATED',
      revision: '5',
      parentReleaseId: uid('c8', 2),
      defaultRulesetId: uid('c9', 1),
      active: false,
      createdAt: iso(now, 20 * DAY),
      publishedAt: null,
    },
    {
      releaseId: uid('c8', 2),
      releaseNo: '1',
      name: 'Lancamento',
      status: 'PUBLISHED',
      revision: '9',
      parentReleaseId: null,
      defaultRulesetId: uid('c9', 1),
      active: true,
      createdAt: iso(now, 80 * DAY),
      publishedAt: iso(now, 70 * DAY),
    },
  ];
}

// ------------------------------------------------------------- ficha 360

function pokemonList(playerIndex, now) {
  const base = (n) => uid('d1', playerIndex * 100 + n);
  const moves = (n) => [
    {
      slotNo: 1,
      moveId: uid('d2', n * 4 + 1),
      slug: 'investida',
      ppCurrent: 30,
      learnedAt: iso(now, 40 * DAY),
    },
    {
      slotNo: 2,
      moveId: uid('d2', n * 4 + 2),
      slug: 'ataque-rapido',
      ppCurrent: null,
      learnedAt: iso(now, 30 * DAY),
    },
  ];
  const ivs = { hp: 21, attack: 18, defense: 25, spAttack: 30, spDefense: 12, speed: null };
  const make = (n, spec, extra) => ({
    id: base(n),
    formSlug: `${spec.slug}-default`,
    speciesSlug: spec.slug,
    nationalDex: spec.nationalDex,
    nickname: null,
    level: 20 + n * 5,
    xp: String(1000 * n),
    currentHp: 40 + n,
    gender: n % 2 === 0 ? 'F' : 'M',
    shiny: false,
    status: 'ACTIVE',
    abilitySlug: ABILITIES[n % 3].slug,
    natureSlug: NATURES[n % 3].slug,
    revision: String(n + 1),
    placement: null,
    ivs,
    moves: moves(n),
    persistentConditions: [],
    ...extra,
  });
  return [
    make(1, SPECIES[3], {
      nickname: 'Faisca',
      placement: { kind: 'TEAM', boxNo: null, slotNo: 1 },
      persistentConditions: [
        {
          key: 'AURA_MISTERIOSA',
          sourceType: 'LEGACY_IMPORT_V0',
          sourceId: uid('d3', 1),
          appliedAt: iso(now, 5 * DAY),
          expiresAt: iso(now, -2 * DAY),
        },
      ],
    }),
    make(2, SPECIES[1], { placement: { kind: 'TEAM', boxNo: null, slotNo: 2 } }),
    make(3, SPECIES[4], { shiny: true, placement: { kind: 'BOX', boxNo: 1, slotNo: 1 } }),
    make(4, SPECIES[0], { nickname: null, placement: { kind: 'BOX', boxNo: 2, slotNo: 5 } }),
  ];
}

function detail(p, now) {
  const empty = p.index === 3;
  const full = p.index === 0;
  const id = playerId(p.index);
  const wallets = empty
    ? []
    : CURRENCIES.map((c, i) => ({
        currencyId: c.currencyId,
        slug: c.slug,
        displayName: c.displayName,
        amount: String((i + 1) * 1250),
        revision: String(i + 2),
        updatedAt: iso(now, (i + 1) * HOUR),
      }));
  const inventory = empty
    ? []
    : ITEMS.map((it, i) => ({
        itemId: it.itemId,
        slug: it.slug,
        quantity: String((i + 1) * 3),
        revision: String(i + 1),
        updatedAt: iso(now, (i + 2) * HOUR),
      }));
  const pokemon = empty
    ? []
    : full
      ? pokemonList(p.index, now)
      : pokemonList(p.index, now).slice(0, 1);

  const battle = p.battle
    ? {
        id: uid('f1', p.index + 1),
        status: p.battle.status,
        battleType: p.battle.type,
        encounterId: null,
        turnNumber: 4,
        version: '7',
        createdAt: iso(now, 20 * 60_000),
        updatedAt: iso(now, 60_000),
        endedAt: null,
        participants: [
          {
            participantId: uid('f2', 1),
            pokemonInstanceId: pokemon[0] ? pokemon[0].id : null,
            level: 25,
            currentHp: 48,
            maxHp: 60,
            majorStatus: { key: 'BURN', counter: 3 },
            moves: [
              { slotNo: 1, ppCurrent: 20, maxPp: 35 },
              { slotNo: 2, ppCurrent: null, maxPp: null },
            ],
          },
          {
            participantId: uid('f2', 2),
            pokemonInstanceId: null,
            level: 22,
            currentHp: 31,
            maxHp: 52,
            majorStatus: null,
            moves: [{ slotNo: 1, ppCurrent: 12, maxPp: 25 }],
          },
        ],
      }
    : null;

  const encounter = p.encounter
    ? {
        id: uid('e1', p.index + 1),
        status: p.encounter.status,
        areaId: p.areaId ?? 'rota-12',
        revision: '3',
        createdAt: iso(now, 15 * 60_000),
        updatedAt: iso(now, 2 * 60_000),
      }
    : null;

  const activity = empty
    ? []
    : [
        {
          kind: 'TRAINER_PROGRESS',
          occurredAt: iso(now, 1 * HOUR),
          subjectId: id,
          sourceType: 'ADMIN_ADJUSTMENT',
          sourceId: uid('d4', 1),
          reason: 'Ajuste combinado depois do evento de sabado',
          correlationId: uid('d5', 1),
        },
        {
          kind: 'WALLET',
          occurredAt: iso(now, 3 * HOUR),
          subjectId: CURRENCIES[0].currencyId,
          sourceType: 'BATTLE_REWARD',
          sourceId: uid('d4', 2),
          reason: null,
          correlationId: null,
        },
        {
          kind: 'INVENTORY',
          occurredAt: iso(now, 5 * HOUR),
          subjectId: ITEMS[0].itemId,
          sourceType: 'LEGACY_IMPORT_V0',
          sourceId: uid('d4', 3),
          reason: null,
          correlationId: null,
        },
        {
          kind: 'POKEMON_HISTORY',
          occurredAt: iso(now, 8 * HOUR),
          subjectId: pokemon[0] ? pokemon[0].id : null,
          sourceType: 'CAPTURE',
          sourceId: uid('d4', 4),
          reason: 'Captura registrada pelo bot',
          correlationId: uid('d5', 4),
        },
      ];

  return {
    player: {
      id,
      status: p.status,
      createdAt: iso(now, 90 * DAY),
      updatedAt: iso(now, 2 * HOUR),
      revision: String(p.index + 4),
    },
    profile: {
      trainerName: p.name,
      originRegionId: p.index === 4 ? null : 'kanto',
      locale: 'pt-BR',
      revision: '2',
    },
    identities: identitiesFor(p.index, now),
    onboarding: empty
      ? { state: null, completedAt: null, revision: null, contentReleaseId: null, rulesetId: null }
      : {
          state: 'COMPLETED',
          completedAt: iso(now, 89 * DAY),
          revision: '2',
          contentReleaseId: uid('c8', 2),
          rulesetId: uid('c9', 1),
        },
    progression: {
      level: p.level,
      insigniaPoints: String(p.level * 10),
      revision: '6',
      unlocks: empty
        ? []
        : [
            {
              key: 'ginasio-1',
              status: 'ACTIVE',
              sourceType: 'BATTLE_REWARD',
              sourceId: uid('d6', 1),
              unlockedAt: iso(now, 60 * DAY),
              revokedAt: null,
              revision: '1',
            },
            {
              key: 'recurso-antigo-7',
              status: 'REVOKED',
              sourceType: 'LEGACY_IMPORT_V0',
              sourceId: uid('d6', 2),
              unlockedAt: iso(now, 70 * DAY),
              revokedAt: iso(now, 10 * DAY),
              revision: '2',
            },
          ],
    },
    location: p.areaId
      ? { areaId: p.areaId, enteredAt: iso(now, 30 * 60_000), revision: '4' }
      : null,
    wallets,
    inventory,
    pokemon,
    pokedex: empty
      ? { speciesSeen: 0, speciesCaught: 0, entries: [] }
      : {
          speciesSeen: 3,
          speciesCaught: 2,
          entries: SPECIES.slice(0, 3).map((s, i) => ({
            speciesId: s.speciesId,
            nationalDex: s.nationalDex,
            slug: s.slug,
            seenCount: String(i + 2),
            caughtCount: String(i),
          })),
        },
    activeEncounter: encounter,
    activeBattle: battle,
    effects: empty
      ? []
      : [
          {
            id: uid('d7', 1),
            effectId: EFFECTS[0].effectId,
            effectSlug: EFFECTS[0].slug,
            playerId: id,
            pokemonInstanceId: null,
          },
          {
            id: uid('d7', 2),
            effectId: EFFECTS[2].effectId,
            effectSlug: EFFECTS[2].slug,
            playerId: null,
            pokemonInstanceId: pokemon[0] ? pokemon[0].id : null,
          },
        ],
    recentActivity: activity,
    unsupportedSections: empty ? [] : ['mochila-v2'],
  };
}

// ----------------------------------------------------------------- auditoria

const AUDIT_STATUSES = [
  'APPLIED',
  'DRAFT',
  'VALIDATED',
  'SIMULATED',
  'PENDING_CONFIRMATION',
  'PENDING_APPROVAL',
  'READY',
  'REJECTED',
  'FAILED',
  'COMPENSATED',
];

const AUDIT_OPERATIONS = [
  ['player.adjust.wallet', 'PLAYER'],
  ['player.adjust.inventory', 'PLAYER'],
  ['pokemon.create', 'POKEMON'],
  ['batch.preview', 'BATCH'],
  ['batch.execute.low_risk', 'BATCH'],
  ['team.capabilities.replace', 'PRINCIPAL'],
  ['content.release.publish', 'RELEASE'],
  ['operacao.futura.desconhecida', 'GALAXIA'],
];

const AUDIT_ACTORS = ['Marisol Teste', 'Teodoro Prova', 'Aurora Vento'];

function auditEntries(count, now) {
  const entries = [];
  for (let i = 0; i < count; i += 1) {
    const [operationType, targetType] = AUDIT_OPERATIONS[i % AUDIT_OPERATIONS.length];
    const status = AUDIT_STATUSES[i % AUDIT_STATUSES.length];
    // 1 em 5 sem motivo; o 3º tem motivo de 2000 letras.
    const reason = i === 2 ? longReason() : i % 5 === 4 ? null : `Motivo de teste numero ${i + 1}`;
    entries.push({
      operationId: uid('aa', i + 1),
      operationType,
      actorDisplayName: AUDIT_ACTORS[i % AUDIT_ACTORS.length],
      targetType,
      riskTier: i % 5,
      status,
      reason,
      createdAt: iso(now, (i + 1) * HOUR),
      appliedAt: status === 'APPLIED' ? iso(now, (i + 1) * HOUR - 60_000) : null,
    });
  }
  return entries;
}

// -------------------------------------------------------------------- equipe

function team() {
  const principal = (
    id,
    displayName,
    owner,
    receptionStaff,
    capabilities,
    revision,
    status = 'ACTIVE',
  ) => ({
    principalId: id,
    displayName,
    status,
    owner,
    receptionStaff,
    revision,
    capabilities,
  });
  return {
    principals: [
      principal(PRINCIPAL_OWNER, 'Marisol Teste', true, false, ALL_CAPABILITIES, '4'),
      principal(PRINCIPAL_STAFF, 'Teodoro Prova', false, true, STAFF_CAPABILITIES, '7'),
      principal(
        PRINCIPAL_STAFF_2,
        'Iolanda Ensaio',
        false,
        false,
        [...READER_CAPABILITIES, 'future.capability.unknown'],
        '1',
      ),
    ],
    capabilityCatalog: [
      ...CAPABILITY_CATALOG.map(([key, riskTier]) => ({ key, riskTier })),
      { key: 'future.capability.unknown', riskTier: 2 },
    ],
  };
}

// ------------------------------------------------------------------- premium

function premiumDeliveryProducts() {
  return [
    {
      sku: '2XP',
      title: 'XP em dobro',
      maxQuantity: 10,
      entitlementKey: 'XP_2X',
      grantModel: 'TIMED',
      durationSecondsPerUnit: 604_800,
    },
    {
      sku: 'LUCK',
      title: 'Sorte de captura em dobro',
      maxQuantity: 1,
      entitlementKey: 'CAPTURE_LUCK_2X',
      grantModel: 'PERMANENT',
      durationSecondsPerUnit: null,
    },
  ];
}

function premiumRead(resource, targetPlayerId, now) {
  if (resource === 'orders') return { orders: [] };
  if (resource === 'entitlements') {
    return {
      entitlements: [
        {
          playerId: targetPlayerId,
          entitlementKey: 'XP_2X',
          grantModel: 'TIMED',
          administrativeStatus: 'ACTIVE',
          currentlyActive: true,
          startsAt: iso(now, 2 * DAY),
          expiresAt: iso(now, -5 * DAY),
        },
        {
          playerId: targetPlayerId,
          entitlementKey: 'CAPTURE_LUCK_2X',
          grantModel: 'PERMANENT',
          administrativeStatus: 'REVOKED',
          currentlyActive: false,
          startsAt: iso(now, 40 * DAY),
          expiresAt: null,
        },
      ],
    };
  }
  if (resource === 'support') {
    return {
      events: [
        {
          id: uid('e5', 1),
          playerId: targetPlayerId,
          orderId: null,
          actorPrincipalId: PRINCIPAL_OWNER,
          kind: 'NOTE',
          body: 'Jogador avisou que a entrega chegou atrasada.',
          createdAt: iso(now, 3 * HOUR),
        },
        {
          id: uid('e5', 2),
          playerId: targetPlayerId,
          orderId: null,
          actorPrincipalId: PRINCIPAL_STAFF,
          kind: 'RESOLVED',
          body: 'Entrega conferida e confirmada com o jogador.',
          createdAt: iso(now, 1 * HOUR),
        },
      ],
    };
  }
  if (resource === 'deliveries') {
    return {
      deliveries: [
        {
          id: uid('e6', 1),
          requestId: uid('e7', 1),
          entitlementKey: 'XP_2X',
          durationSeconds: 604_800,
          actorPrincipalId: PRINCIPAL_OWNER,
          sku: '2XP',
          quantity: 1,
          reason: 'Compensacao combinada com o jogador',
          createdAt: iso(now, 6 * HOUR),
        },
      ],
    };
  }
  return null;
}

// ------------------------------------------------------------------- rotas

function parseBody(body) {
  if (typeof body !== 'string') return body ?? null;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function capabilitiesOf(scenario) {
  if (scenario === 'owner') return ALL_CAPABILITIES;
  if (scenario === 'staff') return STAFF_CAPABILITIES;
  if (scenario === 'reader') return READER_CAPABILITIES;
  return [];
}

function selfBody(scenario) {
  if (scenario === 'not-admin') return { admin: null };
  return {
    admin: {
      principalId: scenario === 'owner' ? PRINCIPAL_OWNER : PRINCIPAL_STAFF,
      owner: scenario === 'owner',
      capabilities: capabilitiesOf(scenario),
    },
  };
}

const ok = (body) => ({ status: 200, body, counted: null });
const fail = (status, error) => ({ status, body: { error }, counted: null });

/**
 * Resposta do ADM falso a um pedido `/api/hub/admin/**`.
 * @returns {{ status: number, body: unknown, counted: 'write' | 'preview' | null }}
 */
export function mockAdminResponse(scenario, method, url, body, now = Date.now(), options = {}) {
  const parsed = new URL(url, 'http://mock.local');
  const path = parsed.pathname.replace(/^\/api\/hub\/admin\/?/, '').replace(/\/+$/, '');
  const verb = String(method ?? 'GET').toUpperCase();
  const caps = capabilitiesOf(scenario);
  const can = (key) => caps.includes(key);

  if (!ADMIN_SCENARIOS.includes(scenario)) return fail(400, 'unknown_scenario');

  if (verb !== 'GET') {
    const payload = parseBody(body);
    if (
      verb === 'POST' &&
      path === 'operations' &&
      payload &&
      payload.operationType === 'batch.preview' &&
      can('batch.preview')
    ) {
      const players = buildPlayers(options.players ?? 5);
      return {
        status: 200,
        body: {
          operationId: uid('ab', 1),
          status: 'APPLIED',
          replayed: false,
          result: {
            batchId: uid('ab', 2),
            targetCount: 3,
            estimatedChunks: 1,
            chunkSize: 25,
            revision: '1',
            sampleTargetIds: players.slice(0, 3).map((p) => playerId(p.index)),
          },
        },
        counted: 'preview',
      };
    }
    return { status: 503, body: { error: 'mock_admin_write_blocked' }, counted: 'write' };
  }

  if (scenario === 'unauthenticated') return fail(401, 'unauthenticated');
  if (scenario === 'unavailable') return fail(503, 'unavailable');

  if (path === 'self') return ok(selfBody(scenario));
  if (path === 'premium-auth/self') return ok(selfBody(scenario));
  if (scenario === 'not-admin') return fail(403, 'forbidden');

  const total = options.players ?? 5;
  const players = buildPlayers(total);

  if (path === 'players') {
    if (!can('player.read')) return fail(403, 'forbidden');
    const q = (parsed.searchParams.get('q') ?? '').trim().toLowerCase();
    const status = parsed.searchParams.get('status');
    const limit = Math.min(100, Math.max(1, Number(parsed.searchParams.get('limit')) || 25));
    const cursor = parsed.searchParams.get('cursor');
    const start = cursor && /^c:\d+$/.test(cursor) ? Number(cursor.slice(2)) : 0;
    const matches = players.filter(
      (p) =>
        (!status || p.status === status) &&
        (!q || (p.name ?? '').toLowerCase().includes(q) || playerId(p.index).includes(q)),
    );
    const page = matches.slice(start, start + limit);
    const next = start + limit < matches.length ? `c:${start + limit}` : null;
    return ok({ players: page.map((p) => searchItem(p, now)), nextCursor: next });
  }

  const playerMatch = path.match(/^players\/([^/]+)$/);
  if (playerMatch) {
    if (!can('player.read')) return fail(403, 'forbidden');
    const found = players.find((p) => playerId(p.index) === playerMatch[1]);
    return found ? ok({ player: detail(found, now) }) : fail(404, 'player_not_found');
  }

  if (path === 'reward-catalog') {
    const allowed =
      scenario === 'owner' ||
      ['pokemon.create', 'batch.preview', 'inventory.adjust', 'wallet.adjust'].some(can);
    if (!allowed) return fail(403, 'forbidden');
    return ok({
      items: ITEMS,
      currencies: CURRENCIES,
      species: SPECIES,
      forms: FORMS,
      abilities: ABILITIES,
      natures: NATURES,
      effects: EFFECTS,
      releases: releases(now),
    });
  }

  if (path === 'team') {
    if (scenario !== 'owner') return fail(403, 'forbidden');
    return ok(team());
  }

  if (path === 'audit') {
    if (!can('audit.read')) return fail(403, 'forbidden');
    const limit = Math.min(100, Math.max(1, Number(parsed.searchParams.get('limit')) || 100));
    const entries = auditEntries(options.audit ?? 40, now).slice(0, limit);
    return ok({ entries });
  }

  if (path === 'operations') {
    if (!can('batch.preview')) return fail(403, 'forbidden');
    return ok({
      operations: [
        {
          kind: 'MUTATION',
          operationType: 'batch.preview',
          capabilityKey: 'batch.preview',
          riskTier: 1,
          authorizationMode: 'GLOBAL_ONLY',
          policy: {
            version: 1,
            requiresReason: true,
            requiresExpectedRevision: false,
            requiresSimulation: false,
            requiresConfirmation: false,
            requiredApprovals: 0,
          },
        },
      ],
    });
  }

  if (path === 'premium' || path.startsWith('premium/')) {
    if (scenario !== 'owner') return fail(403, 'forbidden');
    return premiumRoute(path, parsed, players, now);
  }

  return fail(404, 'not_found');
}

function premiumRoute(path, parsed, players, now) {
  if (path === 'premium') {
    const target = parsed.searchParams.get('playerId') ?? '';
    const resource = parsed.searchParams.get('resource') ?? '';
    const read = premiumRead(resource, target, now);
    return read ? ok(read) : fail(404, 'not_found');
  }
  if (path === 'premium/players') {
    const q = (parsed.searchParams.get('q') ?? '').trim().toLowerCase();
    const found = players
      .filter((p) => q && (p.name ?? '').toLowerCase().includes(q))
      .slice(0, 10)
      .map((p) => ({
        playerId: playerId(p.index),
        trainerName: p.name,
        trainerLevel: p.level,
        status: p.status,
      }));
    return ok({ players: found });
  }
  if (path === 'premium/delivery/catalog') return ok({ products: premiumDeliveryProducts() });
  if (path === 'premium/delivery/items') {
    return ok({
      items: ITEMS.map(({ itemId, slug, displayName }) => ({ itemId, slug, displayName })),
    });
  }
  if (path === 'premium/delivery/packs/master') {
    return ok({
      sku: 'MASTER',
      quantityPerUnit: 1,
      maxQuantity: 20,
      available: true,
      item: { itemId: ITEMS[4].itemId, displayName: ITEMS[4].displayName },
    });
  }
  if (path === 'premium/delivery/pokemon') {
    return ok({
      forms: FORMS.map(({ formId, speciesSlug, formSlug, displayName }) => ({
        formId,
        speciesSlug,
        formSlug,
        displayName,
      })),
    });
  }
  if (path === 'premium/delivery/cases/catalog') {
    return ok({
      products: [
        { sku: '2XP', title: 'XP em dobro', maxQuantity: 10 },
        { sku: 'MASTER', title: 'Bola Mestra', maxQuantity: 20 },
      ],
    });
  }
  if (path === 'premium/delivery/cases') {
    const target = parsed.searchParams.get('playerId') ?? '';
    return ok({
      cases: [
        {
          id: uid('e8', 1),
          playerId: target,
          sku: '2XP',
          title: 'XP em dobro',
          quantity: 1,
          state: 'OPEN',
          revision: 0,
          openingActorPrincipalId: PRINCIPAL_OWNER,
          createdAt: iso(now, 4 * HOUR),
          updatedAt: iso(now, 4 * HOUR),
        },
      ],
    });
  }
  const eventsMatch = path.match(/^premium\/delivery\/cases\/([^/]+)\/events$/);
  if (eventsMatch) {
    return ok({
      events: [
        {
          id: uid('e9', 1),
          caseId: eventsMatch[1],
          actorPrincipalId: PRINCIPAL_OWNER,
          nextState: 'OPEN',
          note: 'Caso aberto para conferir a entrega.',
          createdAt: iso(now, 4 * HOUR),
        },
      ],
    });
  }
  return fail(404, 'not_found');
}

export const MOCK_ADMIN_LONG_NAME = LONG_NAME;
export const MOCK_ADMIN_FIRST_PLAYER_ID = playerId(0);
export const MOCK_ADMIN_EMPTY_PLAYER_ID = playerId(3);
