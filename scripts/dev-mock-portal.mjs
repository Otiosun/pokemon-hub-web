#!/usr/bin/env node
/**
 * Servidor falso do portal, SÓ para desenvolvimento (spec 5.7).
 *
 *   node scripts/dev-mock-portal.mjs            # ouve 127.0.0.1:8788 (ou MOCK_PORTAL_PORT)
 *   MOCK_PORTAL=1 pnpm dev                      # o Vite manda /api/hub/player/benefits para cá
 *
 * GET  /api/hub/player/benefits                         → resposta do cenário atual (agora)
 * POST /__mock/benefits?scenario=list|empty|unauthenticated|unavailable
 *      &xpExpiresIn=60                                  → (opcional) o XP_2X vence daqui a N segundos
 * *    /api/hub/player/premium/**                        → 503 sempre (trava da loja) e conta o pedido
 * GET  /__mock/premium-calls                            → { count }: quantos pedidos premium chegaram
 */
import { createServer } from 'node:http';
import { MOCK_SCENARIOS, mockBenefitsResponse, mockPremiumResponse } from './devMockPortalData.mjs';

const HOST = '127.0.0.1';
const PORT = Number(process.env.MOCK_PORTAL_PORT ?? 8788);

let scenario = MOCK_SCENARIOS.includes(process.argv[2]) ? process.argv[2] : 'list';
let options = {};
let premiumCalls = 0;

function send(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  if (
    url.pathname === '/api/hub/player/premium' ||
    url.pathname.startsWith('/api/hub/player/premium/')
  ) {
    premiumCalls += 1;
    console.warn(
      `[mock] pedido premium BLOQUEADO: ${req.method} ${url.pathname} (total ${premiumCalls})`,
    );
    const { status, body } = mockPremiumResponse();
    send(res, status, body);
    return;
  }
  if (req.method === 'GET' && url.pathname === '/__mock/premium-calls') {
    send(res, 200, { count: premiumCalls });
    return;
  }
  if (req.method === 'GET' && url.pathname === '/api/hub/player/benefits') {
    const { status, body } = mockBenefitsResponse(scenario, Date.now(), options);
    send(res, status, body);
    return;
  }
  if (req.method === 'POST' && url.pathname === '/__mock/benefits') {
    const next = url.searchParams.get('scenario') ?? scenario;
    if (!MOCK_SCENARIOS.includes(next)) {
      send(res, 400, { error: 'unknown_scenario', scenarios: MOCK_SCENARIOS });
      return;
    }
    scenario = next;
    const seconds = Number(url.searchParams.get('xpExpiresIn'));
    options =
      url.searchParams.has('xpExpiresIn') && Number.isFinite(seconds)
        ? { xpExpiresAt: Date.now() + seconds * 1000 }
        : {};
    console.log(
      `[mock] cenário: ${scenario}${options.xpExpiresAt ? ` (XP vence em ${seconds}s)` : ''}`,
    );
    send(res, 200, { scenario, ...options });
    return;
  }
  send(res, 404, { error: 'not_found' });
});

server.listen(PORT, HOST, () => {
  console.log(`[mock] portal falso em http://${HOST}:${PORT} · cenário: ${scenario}`);
});
