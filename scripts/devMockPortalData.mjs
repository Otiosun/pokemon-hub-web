/**
 * Dados do servidor falso de desenvolvimento (spec 5.7): as respostas de `GET /api/hub/player/benefits` em cada
 * cenário. Só desenvolvimento: nada disto entra no build nem em `api/`.
 */

export const MOCK_SCENARIOS = Object.freeze(['list', 'empty', 'unauthenticated', 'unavailable']);

const PLAYER_ID = '00000000-0000-4000-8000-0000000000b1';
const DAY = 86_400_000;

function iso(ms) {
  return new Date(ms).toISOString();
}

/**
 * Resposta do cenário no instante `now`. `options.xpExpiresAt` (ms) fixa o vencimento do XP_2X — para deixar a tela
 * aberta e ver o benefício virar EXPIRADO sem recarregar.
 */
export function mockBenefitsResponse(scenario, now, options = {}) {
  switch (scenario) {
    case 'list': {
      const xpExpiresAt = options.xpExpiresAt ?? now + 6 * DAY;
      return {
        status: 200,
        body: {
          entitlements: [
            {
              playerId: PLAYER_ID,
              entitlementKey: 'XP_2X',
              grantModel: 'TIMED',
              administrativeStatus: 'ACTIVE',
              startsAt: iso(now - DAY),
              expiresAt: iso(xpExpiresAt),
              revision: '2',
              currentlyActive: xpExpiresAt > now,
            },
            {
              playerId: PLAYER_ID,
              entitlementKey: 'CAPTURE_LUCK_2X',
              grantModel: 'PERMANENT',
              administrativeStatus: 'ACTIVE',
              startsAt: iso(now - 30 * DAY),
              expiresAt: null,
              revision: '1',
              currentlyActive: true,
            },
            {
              playerId: PLAYER_ID,
              entitlementKey: 'SAVE_ASH',
              grantModel: 'PERMANENT',
              administrativeStatus: 'REVOKED',
              startsAt: iso(now - 60 * DAY),
              expiresAt: null,
              revision: '3',
              currentlyActive: false,
            },
          ],
        },
      };
    }
    case 'empty':
      return { status: 200, body: { entitlements: [] } };
    case 'unauthenticated':
      return { status: 401, body: { error: 'unauthenticated' } };
    case 'unavailable':
      return { status: 503, body: { error: 'unavailable' } };
    default:
      return { status: 400, body: { error: 'unknown_scenario', scenarios: MOCK_SCENARIOS } };
  }
}

/**
 * Trava da Champion Store (etapa 5): a loja não cobra nada e não chama rede. Se algum caminho chamar
 * `/api/hub/player/premium/**` no desenvolvimento, o servidor falso recusa com 503 — nunca finge um pedido.
 */
export function mockPremiumResponse() {
  return { status: 503, body: { error: 'mock_premium_blocked' } };
}
