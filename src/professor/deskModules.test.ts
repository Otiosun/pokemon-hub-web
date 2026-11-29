import { describe, expect, it } from 'vitest';
import {
  activeDeskModule,
  DESK_MODULES,
  type DeskModuleId,
  deskModuleState,
  premiumEntry,
} from './deskModules';

const byId = (id: DeskModuleId) => {
  const found = DESK_MODULES.find((module) => module.id === id);
  if (!found) throw new Error(`módulo ${id} ausente`);
  return found;
};

function availability(access: { owner: boolean; capabilities: readonly string[] }) {
  return Object.fromEntries(
    DESK_MODULES.map((module) => [module.id, deskModuleState(module, access).available]),
  );
}

describe('DESK_MODULES', () => {
  it('mantém a ordem e os nomes do menu', () => {
    expect(DESK_MODULES.map((module) => module.id)).toEqual([
      'guide',
      'players',
      'pokemon',
      'economy',
      'world',
      'content',
      'audit',
      'security',
    ]);
    expect(DESK_MODULES.map((module) => module.name)).toEqual([
      'MANUAL',
      'JOGADORES',
      'POKéMON',
      'ECONOMIA',
      'MUNDO E BATALHA',
      'CONTEÚDO',
      'AUDITORIA',
      'EQUIPE',
    ]);
  });

  it('usa os ícones de pixel aprovados', () => {
    expect(DESK_MODULES.map((module) => module.icon)).toEqual(
      [
        'key-item-rotom-catalog',
        'evo-item-thunder-stone',
        'ball-poke',
        'hold-item-lucky-egg',
        'medicine-potion',
        'key-item-town-map',
        'key-item-devon-scope',
        'ball-master',
      ].map((name) => `/assets/console/icons/${name}.png`),
    );
  });

  it('pokemon e world levam à lista de jogadores', () => {
    expect(byId('pokemon').href).toBe('/admin/players');
    expect(byId('world').href).toBe('/admin/players');
  });
});

describe('deskModuleState', () => {
  it('dono sem capacidades: só guia e EQUIPE', () => {
    expect(availability({ owner: true, capabilities: [] })).toEqual({
      guide: true,
      players: false,
      pokemon: false,
      economy: false,
      world: false,
      content: false,
      audit: false,
      security: true,
    });
    expect(deskModuleState(byId('security'), { owner: true, capabilities: [] }).href).toBe(
      '/admin/team',
    );
    expect(deskModuleState(byId('players'), { owner: true, capabilities: [] }).href).toBeNull();
  });

  it('player.read abre guia e jogadores, sem EQUIPE', () => {
    const state = availability({ owner: false, capabilities: ['player.read'] });
    expect(state.guide).toBe(true);
    expect(state.players).toBe(true);
    expect(state.security).toBe(false);
    expect(state.content).toBe(false);
    expect(
      deskModuleState(byId('players'), { owner: false, capabilities: ['player.read'] }),
    ).toEqual({ available: true, href: '/admin/players', grants: 1 });
  });

  it('content.publish abre conteúdo', () => {
    const access = { owner: false, capabilities: ['content.publish'] };
    expect(deskModuleState(byId('content'), access)).toEqual({
      available: true,
      href: '/admin/content',
      grants: 1,
    });
  });

  it('conta só as capacidades do prefixo do módulo', () => {
    const access = {
      owner: false,
      capabilities: ['pokemon.create', 'pokemon.edit.basic', 'audit.read'],
    };
    expect(deskModuleState(byId('pokemon'), access).grants).toBe(2);
    expect(deskModuleState(byId('audit'), access).grants).toBe(1);
  });

  it('EQUIPE: a contagem só vale para o dono; sem dono, nada conta (etapa 8, D7)', () => {
    const caps = ['admin.role.assign', 'community.group.manage', 'batch.preview', 'player.read'];
    expect(deskModuleState(byId('security'), { owner: false, capabilities: caps })).toEqual({
      available: false,
      href: null,
      grants: 0,
    });
    expect(deskModuleState(byId('security'), { owner: true, capabilities: caps })).toEqual({
      available: true,
      href: '/admin/team',
      grants: 3,
    });
    expect(deskModuleState(byId('security'), { owner: true, capabilities: [] })).toEqual({
      available: true,
      href: '/admin/team',
      grants: 0,
    });
  });

  it('EQUIPE nunca abre para quem não é dono', () => {
    expect(
      deskModuleState(byId('security'), {
        owner: false,
        capabilities: ['admin.x', 'batch.preview'],
      }).available,
    ).toBe(false);
  });
});

describe('activeDeskModule', () => {
  it('descobre o módulo pelo endereço', () => {
    expect(activeDeskModule('/admin/players/11111111-1111-4111-8111-111111111111/')).toBe(
      'players',
    );
    expect(activeDeskModule('/admin/players')).toBe('players');
    expect(activeDeskModule('/admin')).toBe('home');
    expect(activeDeskModule('/admin/')).toBe('home');
    expect(activeDeskModule('/admin/team')).toBe('security');
    expect(activeDeskModule('/admin/guia')).toBe('guide');
    expect(activeDeskModule('/admin/rewards')).toBe('economy');
    expect(activeDeskModule('/admin/content')).toBe('content');
    expect(activeDeskModule('/admin/audit')).toBe('audit');
    expect(activeDeskModule('/admin/premium')).toBe('premium');
    expect(activeDeskModule('/jornada')).toBeNull();
    expect(activeDeskModule('/administrador')).toBeNull();
  });
});

describe('premiumEntry', () => {
  it('só para dono com modo ligado', () => {
    const owner = { owner: true, capabilities: [] };
    const staff = { owner: false, capabilities: ['player.read'] };
    expect(premiumEntry(owner, 'preview')).toEqual({ href: '/admin/premium', badge: 'TESTES' });
    expect(premiumEntry(owner, 'local')).toEqual({ href: '/admin/premium', badge: 'AO VIVO' });
    expect(premiumEntry(owner, null)).toBeNull();
    expect(premiumEntry(staff, 'preview')).toBeNull();
  });
});
