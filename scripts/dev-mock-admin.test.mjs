import { afterEach, describe, expect, it, vi } from 'vitest';
import { runBatchRewardPreview } from '../src/features/admin/adminBatchRewardWorkflow.ts';
import {
  PremiumStagePlayerSearch,
  searchPremiumStagePlayers,
} from '../src/features/admin/PremiumStagePlayerSearch.tsx';
import {
  readCaseCatalog,
  readCaseEvents,
  readPlayerCases,
} from '../src/player-api/manualPremiumCasesClient.ts';
import {
  readManualDeliveryCatalog,
  readManualDeliveryHistory,
  submitManualDelivery,
} from '../src/player-api/manualPremiumDeliveryClient.ts';
import { readDeliveryInventoryCatalog } from '../src/player-api/manualPremiumInventoryClient.ts';
import { readMasterBallCatalog } from '../src/player-api/manualPremiumMasterBallClient.ts';
import { readDeliveryPokemonForms } from '../src/player-api/manualPremiumPokemonClient.ts';
import { getAdminAudit } from '../src/player-api/playerPortalAdminAuditClient.ts';
import { getPlayerPortalAdmin } from '../src/player-api/playerPortalAdminClient.ts';
import { prepareAdminOperation } from '../src/player-api/playerPortalAdminOperationsClient.ts';
import {
  adjustAdminPlayer,
  getAdminPlayer,
  searchAdminPlayers,
} from '../src/player-api/playerPortalAdminPlayersClient.ts';
import { getAdminPremiumRead } from '../src/player-api/playerPortalAdminPremiumReadClient.ts';
import { getPremiumSupportEvents } from '../src/player-api/playerPortalAdminPremiumSupportClient.ts';
import { getAdminRewardCatalog } from '../src/player-api/playerPortalAdminRewardCatalogClient.ts';
import {
  getAdminTeam,
  replaceAdminTeamCapabilities,
} from '../src/player-api/playerPortalAdminTeamClient.ts';
import { readPremiumStageSession } from '../src/player-api/premiumStagingAuthClient.ts';
import {
  ADMIN_SCENARIOS,
  MOCK_ADMIN_EMPTY_PLAYER_ID,
  MOCK_ADMIN_FIRST_PLAYER_ID,
  MOCK_ADMIN_LONG_NAME,
  mockAdminResponse,
} from './devMockAdminData.mjs';

const NOW = Date.parse('2026-11-29T12:00:00.000Z');
const REQUEST_ID = '00000000-0000-4000-8000-0000000000c1';
const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';

/** `fetch` falso: devolve o que o servidor falso devolveria e guarda o que foi contado. */
function makeFetcher(scenario, options = {}) {
  const counts = { writes: 0, previews: 0 };
  const calls = [];
  const fetcher = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    const method = init?.method ?? 'GET';
    calls.push(`${method} ${url}`);
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    const {
      status,
      body: out,
      counted,
    } = mockAdminResponse(scenario, method, url, body, NOW, options);
    if (counted === 'write') counts.writes += 1;
    if (counted === 'preview') counts.previews += 1;
    return new Response(JSON.stringify(out), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  };
  return { fetcher, counts, calls };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('servidor falso do ADM (etapa 7)', () => {
  it('os seis cenários', () => {
    expect([...ADMIN_SCENARIOS]).toEqual([
      'owner',
      'staff',
      'reader',
      'not-admin',
      'unauthenticated',
      'unavailable',
    ]);
  });

  it('self: cada cenário passa pelo client de verdade', async () => {
    const owner = await getPlayerPortalAdmin(makeFetcher('owner').fetcher);
    expect(owner.status).toBe('admin');
    const ownerAdmin = owner.status === 'admin' ? owner.admin : null;
    expect(ownerAdmin?.owner).toBe(true);
    expect(ownerAdmin?.capabilities).toContain('central.view');
    expect(ownerAdmin?.capabilities).toContain('admin.role.assign');
    expect(ownerAdmin?.capabilities).toContain('content.rollback_release');

    const staff = await getPlayerPortalAdmin(makeFetcher('staff').fetcher);
    expect(staff.status === 'admin' ? staff.admin.owner : null).toBe(false);
    expect(staff.status === 'admin' ? [...staff.admin.capabilities].sort() : null).toEqual(
      [
        'audit.read',
        'batch.execute.low_risk',
        'batch.preview',
        'player.read',
        'pokemon.create',
        'progression.adjust',
      ].sort(),
    );

    const reader = await getPlayerPortalAdmin(makeFetcher('reader').fetcher);
    expect(reader.status === 'admin' ? reader.admin.capabilities : null).toEqual(['player.read']);

    expect(await getPlayerPortalAdmin(makeFetcher('not-admin').fetcher)).toEqual({
      status: 'not-admin',
    });
    expect(await getPlayerPortalAdmin(makeFetcher('unauthenticated').fetcher)).toEqual({
      status: 'unauthenticated',
    });
    await expect(getPlayerPortalAdmin(makeFetcher('unavailable').fetcher)).rejects.toThrow();
  });

  it('jogadores: 5 fictícios, cursor, filtro e nome de 40 letras', async () => {
    const { fetcher } = makeFetcher('owner');
    const all = await searchAdminPlayers({}, fetcher);
    expect(all.status).toBe('ok');
    const players = all.status === 'ok' ? all.players : [];
    expect(players).toHaveLength(5);
    expect(all.status === 'ok' ? all.nextCursor : 'x').toBeNull();
    expect(players.map((p) => p.status)).toEqual([
      'ACTIVE',
      'ACTIVE',
      'ACTIVE',
      'SUSPENDED',
      'ARCHIVED',
    ]);
    expect(players[0]?.activeBattleId).not.toBeNull();
    expect(players[0]?.activeEncounterId).toBeNull();
    expect(players[1]?.activeEncounterId).not.toBeNull();
    expect(players[2]?.trainerName).toHaveLength(40);
    expect(players[2]?.trainerName).toBe(MOCK_ADMIN_LONG_NAME);
    expect(players[4]?.trainerName).toBeNull();

    const first = await searchAdminPlayers({ limit: 2 }, fetcher);
    expect(first.status === 'ok' ? first.players.length : -1).toBe(2);
    const cursor = first.status === 'ok' ? first.nextCursor : null;
    expect(cursor).not.toBeNull();
    const second = await searchAdminPlayers({ limit: 2, cursor }, fetcher);
    expect(second.status === 'ok' ? second.players[0]?.playerId : null).toBe(players[2]?.playerId);

    const suspended = await searchAdminPlayers({ status: 'SUSPENDED' }, fetcher);
    expect(suspended.status === 'ok' ? suspended.players.length : -1).toBe(1);
    const byName = await searchAdminPlayers({ query: 'caio' }, fetcher);
    expect(byName.status === 'ok' ? byName.players.length : -1).toBe(1);
  });

  it('opção players=50 entrega 50 jogadores (busca do lote, limit 50)', async () => {
    const { fetcher } = makeFetcher('owner', { players: 50 });
    const result = await searchAdminPlayers({ status: 'ACTIVE', limit: 50 }, fetcher);
    expect(result.status === 'ok' ? result.players.length : -1).toBe(48);
    const all = await searchAdminPlayers({ limit: 100 }, fetcher);
    expect(all.status === 'ok' ? all.players.length : -1).toBe(50);
  });

  it('ficha: completa do 1º, vazia do 4º, 404 para id desconhecido', async () => {
    const { fetcher } = makeFetcher('owner');
    const full = await getAdminPlayer(MOCK_ADMIN_FIRST_PLAYER_ID, fetcher);
    expect(full.status).toBe('ok');
    const p = full.status === 'ok' ? full.player : null;
    expect(p?.wallets).toHaveLength(3);
    expect(p?.inventory).toHaveLength(6);
    expect(p?.pokemon).toHaveLength(4);
    expect(p?.pokemon.some((x) => x.shiny)).toBe(true);
    expect(p?.pokemon.some((x) => x.placement?.kind === 'TEAM')).toBe(true);
    expect(p?.pokemon.some((x) => x.placement?.kind === 'BOX')).toBe(true);
    expect(p?.effects).toHaveLength(2);
    expect(p?.activeBattle?.participants).toHaveLength(2);
    expect(p?.activeBattle?.participants[0]?.moves.length).toBeGreaterThan(0);
    expect(p?.recentActivity.some((a) => a.reason === null)).toBe(true);
    expect(p?.recentActivity.some((a) => a.reason !== null)).toBe(true);

    const empty = await getAdminPlayer(MOCK_ADMIN_EMPTY_PLAYER_ID, fetcher);
    const e = empty.status === 'ok' ? empty.player : null;
    expect(e?.pokemon).toEqual([]);
    expect(e?.inventory).toEqual([]);
    expect(e?.wallets).toEqual([]);

    expect(await getAdminPlayer(UNKNOWN_ID, fetcher)).toEqual({ status: 'not-found' });
  });

  it('catálogo, equipe e auditoria passam pelos clients de verdade', async () => {
    const owner = makeFetcher('owner').fetcher;
    const catalog = await getAdminRewardCatalog(owner);
    expect(catalog.status).toBe('ok');
    if (catalog.status === 'ok') {
      expect(catalog.items.length).toBeGreaterThanOrEqual(6);
      expect(catalog.releases.map((r) => r.status)).toContain('PUBLISHED');
    }

    const team = await getAdminTeam(owner);
    expect(team.status).toBe('ok');
    if (team.status === 'ok') {
      expect(team.principals).toHaveLength(3);
      expect(team.principals.filter((x) => x.owner)).toHaveLength(1);
    }

    const audit = await getAdminAudit(100, owner);
    expect(audit.status).toBe('ok');
    if (audit.status === 'ok') {
      expect(audit.entries).toHaveLength(40);
      expect(new Set(audit.entries.map((x) => x.status)).size).toBe(10);
      expect(audit.entries.some((x) => x.reason === null)).toBe(true);
      expect(audit.entries.some((x) => x.reason?.length === 2000)).toBe(true);
    }
    const big = await getAdminAudit(100, makeFetcher('owner', { audit: 100 }).fetcher);
    expect(big.status === 'ok' ? big.entries.length : -1).toBe(100);
  });

  it('capacidade parcial: a equipe sem owner e o leitor ficam de fora do que não têm', async () => {
    const staff = makeFetcher('staff').fetcher;
    expect((await getAdminTeam(staff)).status).toBe('forbidden');
    expect((await getAdminAudit(100, staff)).status).toBe('ok');
    expect((await searchAdminPlayers({}, staff)).status).toBe('ok');
    const reader = makeFetcher('reader').fetcher;
    expect((await searchAdminPlayers({}, reader)).status).toBe('ok');
    expect((await getAdminAudit(100, reader)).status).toBe('forbidden');
    expect((await getAdminRewardCatalog(reader)).status).toBe('forbidden');
    expect((await readPremiumStageSession('owner', staff)).status).toBe('forbidden');
  });

  it('Premium: cada GET passa pelo client de verdade', async () => {
    const { fetcher } = makeFetcher('owner');
    expect(await readPremiumStageSession('owner', fetcher)).toEqual({
      status: 'ready',
      label: 'PROPRIETÁRIO DE STAGING',
    });
    const found = await searchPremiumStagePlayers('aurora', fetcher);
    expect(found).toHaveLength(1);
    expect(found[0]?.playerId).toBe(MOCK_ADMIN_FIRST_PLAYER_ID);
    expect(typeof PremiumStagePlayerSearch).toBe('function');

    expect((await readManualDeliveryCatalog(fetcher)).length).toBeGreaterThan(0);
    expect((await readManualDeliveryHistory(MOCK_ADMIN_FIRST_PLAYER_ID, fetcher)).length).toBe(1);
    expect((await readCaseCatalog(fetcher)).length).toBeGreaterThan(0);
    const cases = await readPlayerCases(MOCK_ADMIN_FIRST_PLAYER_ID, fetcher);
    expect(cases).toHaveLength(1);
    expect((await readCaseEvents(cases[0].id, fetcher)).length).toBe(1);
    expect((await readDeliveryInventoryCatalog(fetcher)).length).toBe(6);
    expect((await readMasterBallCatalog(fetcher)).available).toBe(true);
    expect((await readDeliveryPokemonForms(fetcher)).length).toBeGreaterThan(0);

    const entitlements = await getAdminPremiumRead(
      MOCK_ADMIN_FIRST_PLAYER_ID,
      'entitlements',
      fetcher,
    );
    expect(entitlements.status).toBe('ok');
    const orders = await getAdminPremiumRead(MOCK_ADMIN_FIRST_PLAYER_ID, 'orders', fetcher);
    expect(orders.status).toBe('ok');
    const support = await getPremiumSupportEvents(MOCK_ADMIN_FIRST_PLAYER_ID, fetcher);
    expect(support.status === 'ok' ? support.events.length : -1).toBe(2);
  });

  it('escritas: 503, contadas, e o client nunca devolve "ok"', async () => {
    const { fetcher, counts } = makeFetcher('owner');

    const adjust = await adjustAdminPlayer(
      MOCK_ADMIN_FIRST_PLAYER_ID,
      { requestId: REQUEST_ID, kind: 'PROGRESSION', delta: '5', reason: 'teste' },
      fetcher,
    );
    expect(adjust.status).toBe('rejected');

    const op = await prepareAdminOperation(
      {
        requestId: REQUEST_ID,
        operationType: 'pokemon.archive',
        input: {},
        reason: 'teste',
      },
      fetcher,
    );
    expect(op.status).toBe('rejected');

    const team = await replaceAdminTeamCapabilities(
      {
        principalId: 'b0000000-0000-4000-8000-000000000002',
        capabilities: ['player.read'],
        reason: 'teste',
        expectedRevision: '7',
      },
      fetcher,
    );
    expect(team.status).toBe('rejected');

    const delivery = await submitManualDelivery(
      {
        requestId: REQUEST_ID,
        playerId: MOCK_ADMIN_FIRST_PLAYER_ID,
        sku: '2XP',
        quantity: 1,
        reason: 'teste de entrega',
      },
      fetcher,
    );
    expect(delivery.status).toBe('unavailable');

    expect(counts).toEqual({ writes: 4, previews: 0 });
    const blocked = mockAdminResponse('owner', 'POST', '/api/hub/admin/anything', {}, NOW);
    expect(blocked).toEqual({
      status: 503,
      body: { error: 'mock_admin_write_blocked' },
      counted: 'write',
    });
  });

  it('prévia de lote: única escrita que responde, contada à parte', async () => {
    const { fetcher, counts } = makeFetcher('owner');
    vi.stubGlobal('fetch', fetcher);
    const result = await runBatchRewardPreview({
      requestId: REQUEST_ID,
      operationType: 'batch.preview',
      input: {
        selector: { kind: 'PLAYER_FILTER', status: 'ACTIVE', limit: 1000 },
        action: { kind: 'TRAINER_PROGRESSION_ADJUST', delta: '1' },
        chunkSize: 25,
      },
      reason: 'prévia de teste',
    });
    expect(result.status).toBe('applied');
    if (result.status === 'applied') {
      expect(result.value.targetCount).toBe(3);
      expect(result.value.sampleTargetIds).toHaveLength(3);
    }
    expect(counts).toEqual({ writes: 0, previews: 1 });
  });

  it('nenhum dado do mock parece pessoa real', () => {
    const urls = [
      'self',
      'players?limit=100',
      `players/${MOCK_ADMIN_FIRST_PLAYER_ID}`,
      `players/${MOCK_ADMIN_EMPTY_PLAYER_ID}`,
      'reward-catalog',
      'team',
      'audit?limit=100',
      'operations',
      'premium-auth/self',
      'premium/players?q=a',
      `premium?playerId=${MOCK_ADMIN_FIRST_PLAYER_ID}&resource=support`,
      `premium?playerId=${MOCK_ADMIN_FIRST_PLAYER_ID}&resource=entitlements`,
      `premium?playerId=${MOCK_ADMIN_FIRST_PLAYER_ID}&resource=deliveries`,
      'premium/delivery/catalog',
      'premium/delivery/items',
      'premium/delivery/packs/master',
      'premium/delivery/pokemon',
      'premium/delivery/cases/catalog',
      `premium/delivery/cases?playerId=${MOCK_ADMIN_FIRST_PLAYER_ID}`,
    ];
    for (const url of urls) {
      const { status, body } = mockAdminResponse(
        'owner',
        'GET',
        `/api/hub/admin/${url}`,
        undefined,
        NOW,
        { players: 50, audit: 100 },
      );
      expect(status, url).toBe(200);
      expect(JSON.stringify(body), url).not.toMatch(/@|\.com\b/);
    }
  });

  it('rota desconhecida e cenário desconhecido', () => {
    expect(mockAdminResponse('owner', 'GET', '/api/hub/admin/nada', undefined, NOW).status).toBe(
      404,
    );
    expect(mockAdminResponse('qualquer', 'GET', '/api/hub/admin/self', undefined, NOW).status).toBe(
      400,
    );
  });
});
