import { describe, expect, it } from 'vitest';
import type { PlayerPortalBattleCombatant } from '../../../player-api/playerPortalClient';
import {
  battleSide,
  battleStatusLabel,
  battleTypeLabel,
  displayValue,
  entryCursorExpired,
  entryCursorUpgrade,
  hasPokedexRecord,
  journeyActionIcon,
  journeyActions,
  journeyMessages,
  journeyStrip,
  journeySummary,
  journeyTabs,
  locationLabel,
  missingTrainerCardLabel,
  professionLabel,
} from './journeyView';

const icons = import.meta.glob('/public/assets/console/icons/*.png', {
  query: '?url',
  import: 'default',
  eager: true,
});
const available = new Set<string>(Object.keys(icons).map((key) => key.replace(/^\/public/, '')));

const noExtras = {
  cardLabel: null,
  isZhoulia: false,
  canEditProfile: false,
  pending: null,
  battle: null,
};

const combatant = (
  over: Partial<PlayerPortalBattleCombatant> = {},
): PlayerPortalBattleCombatant => ({
  sideNo: 1,
  playerSide: true,
  active: true,
  displayName: 'Pikachu',
  level: 31,
  currentHp: 40,
  maxHp: 80,
  conditions: [],
  moves: [],
  ...over,
});

describe('journeyTabs', () => {
  it('SOBRE só com dados pessoais', () => {
    expect(journeyTabs(false)).toEqual(['CARD', 'REGISTRO']);
    expect(journeyTabs(true)).toEqual(['CARD', 'SOBRE', 'REGISTRO']);
  });
});

describe('journeyStrip (G1: linha fina de contadores; recado curto que cresce)', () => {
  const counts = { level: 73, badges: { earned: 8, total: 8 }, species: 386 };

  it('autenticado: NV · INSÍGNIAS x/8 · ESPÉCIES, sem recado', () => {
    expect(journeyStrip('authenticated', counts)).toEqual({
      counters: [
        { label: 'NV', value: '73' },
        { label: 'INSÍGNIAS', value: '8/8' },
        { label: 'ESPÉCIES', value: '386' },
      ],
      message: null,
      status: null,
    });
  });

  it('o que não se sabe não aparece (nunca "--" no lugar de um contador inteiro)', () => {
    expect(
      journeyStrip('authenticated', { level: null, badges: null, species: null }).counters,
    ).toEqual([{ label: 'NV', value: '--' }]);
    expect(
      journeyStrip('authenticated', { level: 5, badges: { earned: 0, total: 0 }, species: 0 })
        .counters,
    ).toEqual([
      { label: 'NV', value: '5' },
      { label: 'ESPÉCIES', value: '0' },
    ]);
  });

  it('sem sessão: placa e frase curta separadas na faixa (R2); a frase inteira de antes no leitor de tela', () => {
    expect(journeyStrip('loading', counts)).toEqual({
      counters: [],
      message: { plate: 'CONECTANDO', short: 'Conectando registro...' },
      status: 'CONECTANDO · Conectando registro...',
    });
    expect(journeyStrip('unauthenticated', counts)).toMatchObject({
      message: { plate: 'NÃO CONECTADO', short: 'Abra o link do Rotom' },
      status: 'NÃO CONECTADO · Abra seu link do Beyond enviado pelo Rotom',
    });
    expect(journeyStrip('invalid_ticket', counts)).toMatchObject({
      message: { plate: 'LINK INVÁLIDO', short: 'Link vencido ou já usado' },
      status: 'LINK INVÁLIDO · Este link expirou ou já foi utilizado',
    });
    expect(journeyStrip('ineligible', counts)).toMatchObject({
      message: { plate: 'INDISPONÍVEL', short: 'Registro ainda sem acesso' },
      status: 'INDISPONÍVEL · Seu registro ainda não pode acessar o Beyond',
    });
    expect(journeyStrip('unavailable', counts)).toMatchObject({
      message: { plate: 'INDISPONÍVEL', short: 'Registro fora do ar' },
      status: 'INDISPONÍVEL · O Beyond não conseguiu carregar seu registro agora',
    });
  });

  it('a frase curta cabe numa linha a 320px (≤ 26 letras) e a placa é curta (≤ 14)', () => {
    for (const session of [
      'loading',
      'unauthenticated',
      'invalid_ticket',
      'ineligible',
      'unavailable',
    ] as const) {
      const message = journeyStrip(session, counts).message;
      expect(message?.short.length ?? 0, session).toBeLessThanOrEqual(26);
      expect(message?.plate.length ?? 0, session).toBeLessThanOrEqual(14);
    }
  });
});

describe('journeySummary (G2: a linha-resumo do celular)', () => {
  const pending = {
    count: 2,
    pokemon: 'Charizard',
    move: 'Dragon Claw',
    instanceId: 'abc',
    blocked: false,
  };

  it('golpe pendente vence: FALTA DECIDIR · 2 golpes', () => {
    const actions = journeyActions({ ...noExtras, pending, battle: { turn: 4, type: 'WILD' } });
    expect(journeySummary(actions)).toEqual({
      id: 'moves',
      plate: 'FALTA DECIDIR',
      text: '2 golpes',
    });
  });

  it('um golpe só: singular', () => {
    const actions = journeyActions({ ...noExtras, pending: { ...pending, count: 1 } });
    expect(journeySummary(actions)?.text).toBe('1 golpe');
  });

  it('golpe travado pela batalha: a batalha vem primeiro', () => {
    const actions = journeyActions({
      ...noExtras,
      pending: { ...pending, blocked: true },
      battle: { turn: 4, type: 'WILD' },
    });
    expect(journeySummary(actions)).toEqual({
      id: 'battle',
      plate: 'BATALHA ATIVA',
      text: 'Turno 4',
    });
  });

  it('nada pedindo atenção: sem linha', () => {
    expect(journeySummary(journeyActions(noExtras))).toBeNull();
  });
});

describe('journeyActions', () => {
  it('sem cartão, pendente nem batalha: só Bolsa e Benefícios', () => {
    const actions = journeyActions(noExtras);
    expect(actions.map((a) => a.id)).toEqual(['bag', 'benefits']);
    expect(actions[0]).toMatchObject({ plate: 'BOLSA', href: '/jornada/inventario' });
    expect(actions[1]).toMatchObject({
      plate: 'MEUS BENEFÍCIOS',
      href: '/jornada/beneficios',
      parent: '/jornada',
    });
  });

  it('ordem completa: golpe, batalha, cartão, editar, bolsa, benefícios', () => {
    const actions = journeyActions({
      cardLabel: 'VER TRAINER CARD',
      isZhoulia: false,
      canEditProfile: true,
      pending: {
        count: 1,
        pokemon: 'Pikachu',
        move: 'Thunderbolt',
        instanceId: 'abc',
        blocked: false,
      },
      battle: { turn: 4, type: 'WILD' },
    });
    expect(actions.map((a) => a.id)).toEqual([
      'moves',
      'battle',
      'card',
      'edit',
      'bag',
      'benefits',
    ]);
    expect(actions[0]).toMatchObject({
      plate: 'FALTA DECIDIR',
      detail: '1 decisão de golpe · Pikachu quer aprender Thunderbolt',
      href: '/pokemon/abc?focus=moves',
      parent: '/jornada',
      attention: true,
    });
    expect(actions[1]).toMatchObject({ plate: 'BATALHA ATIVA', detail: 'Turno 4 · SELVAGEM' });
    expect(actions[2]).toMatchObject({
      plate: 'VER TRAINER CARD',
      detail: 'Abrir a versão oficial para compartilhar',
    });
    expect(actions[3]).toMatchObject({ plate: 'EDITAR PERFIL' });
  });

  it('cartão Zhoulia: gerar o PNG', () => {
    const card = journeyActions({
      ...noExtras,
      cardLabel: 'EMITIR TRAINER CARD',
      isZhoulia: true,
    })[0];
    expect(card).toMatchObject({ id: 'card', detail: 'Gerar a versão oficial em PNG' });
  });

  it('pendente bloqueado pela batalha: o detalhe manda finalizar a batalha', () => {
    const moves = journeyActions({
      ...noExtras,
      pending: { count: 1, pokemon: 'Pikachu', move: 'Surf', instanceId: 'x', blocked: true },
    })[0];
    expect(moves?.detail).toContain('Finalize a batalha ativa para alterar o moveset');
    expect(moves?.detail).not.toContain('quer aprender');
  });

  it('2 pendentes: "2 decisões de golpe"', () => {
    const moves = journeyActions({
      ...noExtras,
      pending: { count: 2, pokemon: 'Pikachu', move: 'Surf', instanceId: 'x', blocked: false },
    })[0];
    expect(moves?.detail).toContain('2 decisões de golpe');
  });

  it('todo ícone de ação existe', () => {
    for (const id of ['moves', 'battle', 'card', 'edit', 'bag', 'benefits'] as const) {
      expect(available, id).toContain(journeyActionIcon(id));
    }
  });
});

describe('batalha', () => {
  it('sem combatente ativo', () => {
    expect(battleSide(undefined)).toEqual({ name: '—', line: 'Sem combatente ativo', hp: null });
  });

  it('sem nome e sem condições: — e OK', () => {
    const side = battleSide(combatant({ displayName: null, conditions: [] }));
    expect(side.name).toBe('—');
    expect(side.line).toContain('OK');
    expect(side.line).toBe('Nv. 31 · PS 40/80 · OK');
    expect(side.hp).toEqual({ current: 40, max: 80 });
  });

  it('condições juntas', () => {
    expect(battleSide(combatant({ conditions: ['BURN', 'CONFUSED'] })).line).toContain(
      'BURN · CONFUSED',
    );
  });

  it('tipos e status em português', () => {
    expect(battleTypeLabel('WILD')).toBe('SELVAGEM');
    expect(battleTypeLabel('NPC')).toBe('TREINADOR');
    expect(battleTypeLabel('PVP')).toBe('JOGADOR');
    expect(battleStatusLabel('ACTIVE')).toBe('EM ANDAMENTO');
    expect(battleStatusLabel('RESOLVING_TURN')).toBe('RESOLVENDO TURNO');
    expect(battleStatusLabel('WON')).toBe('VITÓRIA');
    expect(battleStatusLabel('CANCELLED')).toBe('CANCELADA');
  });
});

describe('textos de antes', () => {
  it('profissão, valores, local, registro da dex, campo que falta', () => {
    expect(professionLabel('COLECIONADOR_TCG')).toBe('Colecionador — TCG');
    expect(professionLabel(null)).toBeNull();
    expect(displayValue(null, 'Não disponível')).toBe('Não disponível');
    expect(displayValue('', 'x')).toBe('x');
    expect(displayValue(0, 'x')).toBe('0');
    const location = {
      areaDisplayName: 'Vila dos Arrozais',
      regionDisplayName: 'Zhoulia',
    } as Parameters<typeof locationLabel>[0];
    expect(locationLabel(location)).toBe('Vila dos Arrozais · Zhoulia');
    expect(locationLabel({ ...location, areaDisplayName: 'Zhoulia' })).toBe('Zhoulia');
    expect(hasPokedexRecord('0', '0')).toBe(false);
    expect(hasPokedexRecord('0', '2')).toBe(true);
    expect(hasPokedexRecord('abc', '0')).toBe(false);
    expect(missingTrainerCardLabel('photo')).toBe('foto');
  });
});

describe('journeyMessages ("Perfil salvo." não esconde nada)', () => {
  const base = { error: null, session: null, notice: null, noticeFresh: false, editing: false };
  it('o aviso novo vai à faixa e ao leitor; velho, só ao leitor', () => {
    expect(journeyMessages({ ...base, notice: 'Perfil salvo.', noticeFresh: true })).toEqual({
      strip: 'Perfil salvo.',
      plate: null,
      status: 'Perfil salvo.',
    });
    expect(journeyMessages({ ...base, notice: 'Perfil salvo.' })).toEqual({
      strip: '',
      plate: null,
      status: 'Perfil salvo.',
    });
  });

  it('erro e estado da sessão vencem o aviso; a sessão vai curta à faixa e inteira ao leitor', () => {
    const session = {
      plate: 'INDISPONÍVEL',
      short: 'Registro fora do ar',
      status: 'INDISPONÍVEL · O Beyond não conseguiu carregar seu registro agora',
    };
    expect(
      journeyMessages({ ...base, session, notice: 'Perfil salvo.', noticeFresh: true }),
    ).toEqual({
      strip: 'Registro fora do ar',
      plate: 'INDISPONÍVEL',
      status: session.status,
    });
    expect(
      journeyMessages({
        ...base,
        error: 'Use uma imagem de até 8 MB.',
        session,
        notice: 'x',
        noticeFresh: true,
      }).strip,
    ).toBe('Use uma imagem de até 8 MB.');
  });

  it('na edição o aviso não aparece', () => {
    expect(
      journeyMessages({ ...base, notice: 'Perfil salvo.', noticeFresh: true, editing: true }),
    ).toEqual({
      strip: '',
      plate: null,
      status: '',
    });
  });
});

describe('cursor de entrada da Jornada (corrida: a ação com atenção chega depois)', () => {
  const tab = { id: 'tab' };
  const attention = { id: 'falta-decidir' };
  it('o cursor ainda no lugar automático vai para a ação que apareceu depois', () => {
    expect(entryCursorUpgrade({ placed: tab, active: tab, better: attention })).toBe(attention);
  });
  it('quem já mexeu o cursor (ou memória) fica onde está', () => {
    expect(entryCursorUpgrade({ placed: tab, active: attention, better: attention })).toBeNull();
    expect(
      entryCursorUpgrade({ placed: tab, active: { id: 'outro' }, better: attention }),
    ).toBeNull();
    expect(entryCursorUpgrade({ placed: null, active: tab, better: attention })).toBeNull();
  });
  it('nada melhor (ou o mesmo item): nada muda', () => {
    expect(entryCursorUpgrade({ placed: tab, active: tab, better: null })).toBeNull();
    expect(entryCursorUpgrade({ placed: tab, active: tab, better: tab })).toBeNull();
  });
});

describe('cursor de entrada: a espera acaba quando o portal respondeu (portão r2 da etapa 6, M3)', () => {
  it('escolhas e batalha já responderam e nada pede atenção: a entrada não espera mais', () => {
    expect(
      entryCursorExpired({ moves: 'authenticated', battle: 'authenticated', attention: false }),
    ).toBe(true);
    expect(
      entryCursorExpired({ moves: 'unavailable', battle: 'unauthenticated', attention: false }),
    ).toBe(true);
  });
  it('ainda carregando (ou com atenção, que leva o cursor): continua esperando', () => {
    expect(
      entryCursorExpired({ moves: 'loading', battle: 'authenticated', attention: false }),
    ).toBe(false);
    expect(
      entryCursorExpired({ moves: 'authenticated', battle: 'loading', attention: false }),
    ).toBe(false);
    expect(
      entryCursorExpired({ moves: 'authenticated', battle: 'authenticated', attention: true }),
    ).toBe(false);
  });
});
