import { describe, expect, it } from 'vitest';
import type { PlayerPortalBattleCombatant } from '../../../player-api/playerPortalClient';
import {
  battleSide,
  battleStatusLabel,
  battleTypeLabel,
  displayValue,
  hasPokedexRecord,
  journeyActionIcon,
  journeyActions,
  journeyMessages,
  journeyStrip,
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

const noExtras = { cardLabel: null, isZhoulia: false, canEditProfile: false, pending: null, battle: null };

const combatant = (over: Partial<PlayerPortalBattleCombatant> = {}): PlayerPortalBattleCombatant => ({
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

describe('journeyStrip', () => {
  it('autenticado: NV/nível, sem recado', () => {
    expect(journeyStrip('authenticated', 73)).toEqual({ label: 'NV', value: '73', message: null });
  });

  it('sem sessão: o subtítulo de estado de antes vira recado', () => {
    expect(journeyStrip('invalid_ticket', null).message).toContain('Este link expirou ou já foi utilizado');
    expect(journeyStrip('loading', null).message).toBe('CONECTANDO · Conectando registro...');
    expect(journeyStrip('unauthenticated', null).message).toBe(
      'NÃO CONECTADO · Abra seu link do Beyond enviado pelo Rotom',
    );
    expect(journeyStrip('ineligible', null).message).toBe(
      'INDISPONÍVEL · Seu registro ainda não pode acessar o Beyond',
    );
    expect(journeyStrip('unavailable', null).message).toBe(
      'INDISPONÍVEL · O Beyond não conseguiu carregar seu registro agora',
    );
  });

  it('o rótulo de estado de antes chega à faixa e ao leitor de tela (vai no recado)', () => {
    expect(journeyStrip('invalid_ticket', null)).toMatchObject({
      label: 'ACESSO',
      value: 'LINK INVÁLIDO',
      message: 'LINK INVÁLIDO · Este link expirou ou já foi utilizado',
    });
  });
});

describe('journeyActions', () => {
  it('sem cartão, pendente nem batalha: só Bolsa e Benefícios', () => {
    const actions = journeyActions(noExtras);
    expect(actions.map((a) => a.id)).toEqual(['bag', 'benefits']);
    expect(actions[0]).toMatchObject({ plate: 'BOLSA', href: '/jornada/inventario' });
    expect(actions[1]).toMatchObject({ plate: 'MEUS BENEFÍCIOS', href: '/jornada/beneficios', parent: '/jornada' });
  });

  it('ordem completa: golpe, batalha, cartão, editar, bolsa, benefícios', () => {
    const actions = journeyActions({
      cardLabel: 'VER TRAINER CARD',
      isZhoulia: false,
      canEditProfile: true,
      pending: { count: 1, pokemon: 'Pikachu', move: 'Thunderbolt', instanceId: 'abc', blocked: false },
      battle: { turn: 4, type: 'WILD' },
    });
    expect(actions.map((a) => a.id)).toEqual(['moves', 'battle', 'card', 'edit', 'bag', 'benefits']);
    expect(actions[0]).toMatchObject({
      plate: 'FALTA DECIDIR',
      detail: '1 decisão de golpe · Pikachu quer aprender Thunderbolt',
      href: '/pokemon/abc?focus=moves',
      parent: '/jornada',
      attention: true,
    });
    expect(actions[1]).toMatchObject({ plate: 'BATALHA ATIVA', detail: 'Turno 4 · SELVAGEM' });
    expect(actions[2]).toMatchObject({ plate: 'VER TRAINER CARD', detail: 'Abrir a versão oficial para compartilhar' });
    expect(actions[3]).toMatchObject({ plate: 'EDITAR PERFIL' });
  });

  it('cartão Zhoulia: gerar o PNG', () => {
    const card = journeyActions({ ...noExtras, cardLabel: 'EMITIR TRAINER CARD', isZhoulia: true })[0];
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
    expect(battleSide(combatant({ conditions: ['BURN', 'CONFUSED'] })).line).toContain('BURN · CONFUSED');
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
      status: 'Perfil salvo.',
    });
    expect(journeyMessages({ ...base, notice: 'Perfil salvo.' })).toEqual({ strip: '', status: 'Perfil salvo.' });
  });

  it('erro e estado da sessão vencem o aviso', () => {
    const session = 'INDISPONÍVEL · O Beyond não conseguiu carregar seu registro agora';
    expect(journeyMessages({ ...base, session, notice: 'Perfil salvo.', noticeFresh: true })).toEqual({
      strip: session,
      status: session,
    });
    expect(journeyMessages({ ...base, error: 'Use uma imagem de até 8 MB.', session, notice: 'x', noticeFresh: true }).strip).toBe(
      'Use uma imagem de até 8 MB.',
    );
  });

  it('na edição o aviso não aparece', () => {
    expect(journeyMessages({ ...base, notice: 'Perfil salvo.', noticeFresh: true, editing: true })).toEqual({
      strip: '',
      status: '',
    });
  });
});
