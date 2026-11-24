import { describe, expect, it } from 'vitest';
import type { PlayerBenefit } from '../../../player-api/playerPortalBenefitsClient';
import {
  benefitArt,
  benefitCounts,
  benefitDate,
  benefitFacts,
  benefitLines,
  benefitRows,
  benefitsAnnouncement,
  benefitsStatePlate,
  benefitThumb,
  benefitValidity,
} from './benefitsView';

const art = import.meta.glob(
  [
    '/public/champion-store/*.jpg',
    '/public/champion-store/thumbs/*.webp',
    '/public/assets/console/icons/*.png',
  ],
  {
    query: '?url',
    import: 'default',
    eager: true,
  },
);
const available = new Set<string>(Object.keys(art).map((key) => key.replace(/^\/public/, '')));

const NOW = Date.parse('2026-11-24T12:00:00.000Z');
const DAY = 86_400_000;

const benefit = (overrides: Partial<PlayerBenefit>): PlayerBenefit => ({
  playerId: '00000000-0000-4000-8000-0000000000b1',
  entitlementKey: 'XP_2X',
  grantModel: 'TIMED',
  administrativeStatus: 'ACTIVE',
  startsAt: '2026-11-20T12:00:00.000Z',
  expiresAt: new Date(NOW + 6 * DAY).toISOString(),
  revision: '1',
  currentlyActive: true,
  ...overrides,
});

const xp = benefit({ expiresAt: new Date(NOW + 60_000).toISOString() });
const luck = benefit({
  entitlementKey: 'CAPTURE_LUCK_2X',
  grantModel: 'PERMANENT',
  expiresAt: null,
});
const revoked = benefit({
  entitlementKey: 'SAVE_ASH',
  grantModel: 'PERMANENT',
  administrativeStatus: 'REVOKED',
  expiresAt: null,
  currentlyActive: true,
});

describe('benefitDate e benefitValidity (as frases de hoje)', () => {
  it('data pt-BR curta; inválida vira travessão', () => {
    expect(benefitDate('2026-11-20T12:00:00.000Z')).toBe(
      new Date('2026-11-20T12:00:00.000Z').toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    );
    expect(benefitDate('não é data')).toBe('—');
  });

  it('validade: permanente, sem prazo informado e com data', () => {
    expect(benefitValidity(luck)).toBe('Sem prazo de expiração');
    expect(benefitValidity(benefit({ expiresAt: null }))).toBe('Prazo não informado');
    expect(benefitValidity(xp)).toBe(`Até ${benefitDate(xp.expiresAt ?? '')}`);
  });
});

describe('benefitArt', () => {
  it('arte da Champion Store e o Lucky Egg local, todos existentes', () => {
    expect(benefitArt('xp')).toBe('/champion-store/double-xp.jpg');
    expect(benefitArt('luck')).toBe('/champion-store/blessing-luck.jpg');
    expect(benefitArt('other')).toBe('/assets/console/icons/hold-item-lucky-egg.png');
    for (const kind of ['xp', 'luck', 'other'] as const) {
      expect(available, kind).toContain(benefitArt(kind));
    }
  });
});

describe('benefitRows', () => {
  it('ativo → expirado → revogado; o que vence com a tela aberta desce', () => {
    const before = benefitRows([revoked, xp, luck], NOW);
    expect(before.map((row) => [row.key, row.state])).toEqual([
      ['CAPTURE_LUCK_2X', 'active'],
      ['XP_2X', 'active'],
      ['SAVE_ASH', 'revoked'],
    ]);
    const after = benefitRows([revoked, xp, luck], NOW + 61_000);
    expect(after.map((row) => [row.key, row.state, row.statusLabel])).toEqual([
      ['CAPTURE_LUCK_2X', 'active', 'ATIVO'],
      ['XP_2X', 'expired', 'EXPIRADO'],
      ['SAVE_ASH', 'revoked', 'REVOGADO'],
    ]);
    expect(after[1]?.remaining).toBe('Encerrado');
  });

  it('REVOKED com currentlyActive:true é revogado', () => {
    const [row] = benefitRows([revoked], NOW);
    expect(row?.state).toBe('revoked');
    expect(row?.statusLabel).toBe('REVOGADO');
    expect(row?.remaining).toBe('Revogado');
  });

  it('a linha leva a miniatura leve (G21): 88 × 88 webp da Champion Store ou o Lucky Egg', () => {
    expect(benefitThumb('xp')).toBe('/champion-store/thumbs/double-xp-88.webp');
    expect(benefitThumb('luck')).toBe('/champion-store/thumbs/blessing-luck-88.webp');
    expect(benefitThumb('other')).toBe('/assets/console/icons/hold-item-lucky-egg.png');
    for (const kind of ['xp', 'luck', 'other'] as const) {
      expect(available, kind).toContain(benefitThumb(kind));
    }
  });

  it('a linha inteira: nome, descrição, modelo, datas e arte', () => {
    const [row] = benefitRows([benefit({ expiresAt: null })], NOW);
    expect(row).toEqual({
      key: 'XP_2X',
      name: 'Experiência em dobro',
      description: 'Multiplicador de experiência em atividades elegíveis.',
      state: 'active',
      statusLabel: 'ATIVO',
      modelLabel: 'Vantagem temporária',
      registered: benefitDate('2026-11-20T12:00:00.000Z'),
      validity: 'Prazo não informado',
      remaining: 'Não informado',
      art: '/champion-store/double-xp.jpg',
      thumb: '/champion-store/thumbs/double-xp-88.webp',
    });
    expect(benefitRows([luck], NOW)[0]?.modelLabel).toBe('Vantagem permanente');
  });

  it('empate de estado: entitlementKey em pt-BR; a lista recebida não muda', () => {
    const list = [benefit({ entitlementKey: 'ZETA' }), benefit({ entitlementKey: 'ALFA' })];
    expect(benefitRows(list, NOW).map((row) => row.key)).toEqual(['ALFA', 'ZETA']);
    expect(list.map((entry) => entry.entitlementKey)).toEqual(['ZETA', 'ALFA']);
  });
});

describe('benefitLines e benefitFacts (G8: o detalhe nunca contradiz o estado)', () => {
  it('ativo: o Rotom diz o que a vantagem faz', () => {
    const [row] = benefitRows([xp], NOW);
    expect(row && benefitLines(row)).toEqual([
      'Multiplicador de experiência em atividades elegíveis.',
    ]);
  });

  it('expirado: primeiro que terminou, depois o que fazia', () => {
    const [row] = benefitRows([xp], NOW + 61_000);
    expect(row && benefitLines(row)).toEqual([
      'Essa vantagem já terminou.',
      'Multiplicador de experiência em atividades elegíveis.',
    ]);
  });

  it('revogado: texto próprio, sem "vinculada à sua conta"', () => {
    const [row] = benefitRows([revoked], NOW);
    expect(row && benefitLines(row)).toEqual(['Essa vantagem foi retirada.']);
    expect(JSON.stringify(row && benefitLines(row))).not.toContain('vinculada');
  });

  it('fatos: tempo restante só para quem ainda corre; revogado diz a situação', () => {
    const [active] = benefitRows([xp], NOW - 6 * DAY);
    expect(active && benefitFacts(active).map((fact) => fact.term)).toEqual([
      'Registrado em',
      'Validade',
      'Tempo restante',
    ]);
    const [gone] = benefitRows([revoked], NOW);
    expect(gone && benefitFacts(gone)).toEqual([
      { term: 'Registrado em', value: gone?.registered },
      { term: 'Validade', value: 'Sem prazo de expiração' },
      { term: 'Situação', value: 'Retirada' },
    ]);
    const [ended] = benefitRows([xp], NOW + 61_000);
    expect(ended && benefitFacts(ended)[2]).toEqual({ term: 'Tempo restante', value: 'Encerrado' });
  });
});

describe('benefitCounts e benefitsAnnouncement', () => {
  it('contagens sem zero à esquerda (uma regra só para faixas e minis, r3 arte 4)', () => {
    expect(benefitCounts(benefitRows([xp, luck, revoked], NOW))).toEqual({
      active: '2',
      total: '3',
    });
    expect(benefitCounts([])).toEqual({ active: '0', total: '0' });
  });

  it('o tique de 15 s não muda o anúncio; vencer muda', () => {
    const list = [xp, luck, revoked];
    const now = benefitsAnnouncement(benefitRows(list, NOW - 60_000));
    expect(now).toBe('2 ativos de 3');
    expect(benefitsAnnouncement(benefitRows(list, NOW - 60_000 + 15_000))).toBe(now);
    expect(benefitsAnnouncement(benefitRows(list, NOW + 61_000))).toBe('1 ativo de 3');
  });
});

describe('benefitsStatePlate', () => {
  it('placas e frases de hoje', () => {
    expect(benefitsStatePlate('loading')).toEqual({
      plate: 'CONSULTANDO',
      mark: 'ball',
      lines: ['Consultando seu registro…', 'Verificando as vantagens da sua conta.'],
    });
    expect(benefitsStatePlate('unauthenticated')).toEqual({
      plate: 'SEM SESSÃO',
      mark: 'question',
      lines: [
        'Sua sessão expirou.',
        'Abra novamente o Hub pelo comando /hub no WhatsApp para consultar seus benefícios.',
      ],
    });
    expect(benefitsStatePlate('unavailable')).toEqual({
      plate: 'SEM CONEXÃO',
      mark: 'question',
      lines: [
        'Não foi possível confirmar seus benefícios.',
        'O servidor está indisponível ou ainda não oferece essa consulta. Nenhuma vantagem foi marcada como ausente.',
      ],
    });
    expect(benefitsStatePlate('empty')).toEqual({
      plate: 'NADA AINDA',
      mark: 'ball',
      lines: [
        'Nenhuma vantagem registrada por enquanto.',
        'Quando uma concessão oficial for confirmada, ela aparecerá aqui. Itens e Pokémon entregues são consultados nas suas respectivas coleções.',
      ],
    });
  });
});
