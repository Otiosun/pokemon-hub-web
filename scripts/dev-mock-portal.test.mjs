import { describe, expect, it } from 'vitest';
import { getOwnBenefits } from '../src/player-api/playerPortalBenefitsClient.ts';
import { createPending2XpOrder } from '../src/player-api/playerPortalPremiumCheckoutClient.ts';
import { MOCK_SCENARIOS, mockBenefitsResponse, mockPremiumResponse } from './devMockPortalData.mjs';

const NOW = Date.parse('2026-11-24T12:00:00.000Z');

/** O `fetch` falso devolve a resposta do servidor falso: o cliente de verdade a valida. */
function fakeFetcher(scenario, options) {
  return async () => {
    const { status, body } = mockBenefitsResponse(scenario, NOW, options);
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  };
}

describe('servidor falso de Benefícios (spec 5.7)', () => {
  it('os quatro cenários', () => {
    expect([...MOCK_SCENARIOS]).toEqual(['list', 'empty', 'unauthenticated', 'unavailable']);
  });

  it('cada cenário passa pelo cliente de verdade', async () => {
    const list = await getOwnBenefits(fakeFetcher('list'));
    expect(list.status).toBe('authenticated');
    expect(list.status === 'authenticated' ? list.benefits.length : -1).toBe(3);
    const empty = await getOwnBenefits(fakeFetcher('empty'));
    expect(empty).toEqual({ status: 'authenticated', benefits: [] });
    expect(await getOwnBenefits(fakeFetcher('unauthenticated'))).toEqual({
      status: 'unauthenticated',
    });
    expect(await getOwnBenefits(fakeFetcher('unavailable'))).toEqual({ status: 'unavailable' });
  });

  it('lista: XP_2X temporário (6 dias), CAPTURE_LUCK_2X permanente e SAVE_ASH revogado', async () => {
    const result = await getOwnBenefits(fakeFetcher('list'));
    const benefits = result.status === 'authenticated' ? result.benefits : [];
    const byKey = Object.fromEntries(benefits.map((b) => [b.entitlementKey, b]));
    expect(byKey.XP_2X?.grantModel).toBe('TIMED');
    expect(Date.parse(byKey.XP_2X?.expiresAt ?? '') - NOW).toBe(6 * 86_400_000);
    expect(byKey.CAPTURE_LUCK_2X?.grantModel).toBe('PERMANENT');
    expect(byKey.SAVE_ASH?.administrativeStatus).toBe('REVOKED');
  });

  it('o vencimento do XP pode ser ajustado (para ver EXPIRADO sem recarregar)', async () => {
    const result = await getOwnBenefits(fakeFetcher('list', { xpExpiresAt: NOW + 60_000 }));
    const xp =
      result.status === 'authenticated'
        ? result.benefits.find((b) => b.entitlementKey === 'XP_2X')
        : null;
    expect(xp?.expiresAt).toBe(new Date(NOW + 60_000).toISOString());
  });

  it('cenário desconhecido não finge sessão', () => {
    expect(mockBenefitsResponse('qualquer', NOW).status).toBe(400);
  });
});

describe('trava da loja no servidor falso (etapa 5)', () => {
  it('qualquer pedido premium recebe 503 e o cliente de verdade lê "indisponível"', async () => {
    expect(mockPremiumResponse()).toEqual({ status: 503, body: { error: 'mock_premium_blocked' } });
    const fetcher = async () => {
      const { status, body } = mockPremiumResponse();
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    };
    const result = await createPending2XpOrder(1, '00000000-0000-4000-8000-0000000000c1', fetcher);
    expect(result).toEqual({ status: 'unavailable' });
  });
});
