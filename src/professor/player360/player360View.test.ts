import { describe, expect, it } from 'vitest';
import { EMPTY_PLAYER, FULL_PLAYER, searchItem } from './player360Fixtures';
import {
  activityEntries,
  effectEntries,
  heroStats,
  localeLabel,
  onboardingLabel,
  PLAYER360_TABS,
  playerRow,
  pointsLabel,
  pokemonName,
  profileLines,
  tabBadges,
} from './player360View';

describe('PLAYER360_TABS', () => {
  it('as 6 abas na ordem, com POKéMON de é minúsculo', () => {
    expect(PLAYER360_TABS.map((tab) => tab.id)).toEqual([
      'perfil',
      'carteira',
      'inventario',
      'pokemon',
      'batalha',
      'reparos',
    ]);
    expect(PLAYER360_TABS.map((tab) => tab.label)).toEqual([
      'PERFIL',
      'CARTEIRA',
      'INVENTÁRIO',
      'POKéMON',
      'BATALHA',
      'REPAROS',
    ]);
  });
});

describe('tabBadges', () => {
  it('com batalha: Pokémon, inventário e AO VIVO', () => {
    expect(tabBadges(FULL_PLAYER)).toEqual({ pokemon: '4', inventario: '6', batalha: 'AO VIVO' });
  });

  it('com encontro (sem batalha) também é AO VIVO', () => {
    const encounter = {
      id: 'x',
      status: 'IN_PROGRESS',
      areaId: 'rota-1',
      revision: '1',
      createdAt: '',
      updatedAt: '',
    };
    const badges = tabBadges({ ...FULL_PLAYER, activeBattle: null, activeEncounter: encounter });
    expect(badges.batalha).toBe('AO VIVO');
  });

  it('sem batalha nem encontro e ficha vazia: nenhum selo', () => {
    expect(tabBadges({ ...FULL_PLAYER, activeBattle: null }).batalha).toBeUndefined();
    expect(tabBadges(EMPTY_PLAYER)).toEqual({});
  });
});

describe('playerRow', () => {
  it('suspenso vira Suspenso; nível sem zero; pontos com milhar', () => {
    const row = playerRow(searchItem({ status: 'SUSPENDED', trainerLevel: 7 }));
    expect(row).toEqual({
      name: 'Aurora Vento',
      status: 'Suspenso',
      level: '7',
      points: '12.340',
      live: 'Livre',
    });
  });

  it('estado de agora e nome nulo em texto humano', () => {
    expect(playerRow(searchItem({ activeBattleId: 'b', activeBattleStatus: 'ACTIVE' })).live).toBe(
      'Em batalha',
    );
    const row = playerRow(
      searchItem({
        trainerName: null,
        status: 'ARCHIVED',
        activeEncounterId: 'e',
        activeEncounterStatus: 'WAITING_FOR_MOON',
      }),
    );
    expect(row.name).toBe('Treinador sem nome');
    expect(row.status).toBe('Arquivado');
    expect(row.live).toBe('Em encontro');
  });
});

describe('rótulos humanos da ficha', () => {
  it('pontos: só dígitos ganham milhar; o resto fica como veio', () => {
    expect(pointsLabel('0')).toBe('0');
    expect(pointsLabel('1234567')).toBe('1.234.567');
    expect(pointsLabel('-20')).toBe('-20');
    expect(pointsLabel('abc')).toBe('—');
  });

  it('idioma e cadastro sem código cru', () => {
    expect(localeLabel('pt-BR')).toBe('Português do Brasil');
    expect(localeLabel(null)).toBe('—');
    expect(localeLabel('xx-YY')).toBe('Outro idioma');
    expect(onboardingLabel('COMPLETED')).toBe('Concluído');
    expect(onboardingLabel(null)).toBe('Não começou');
    expect(onboardingLabel('SOMETHING_NEW')).toBe('Outro estado');
  });

  it('os 4 quadros do herói', () => {
    expect(heroStats(FULL_PLAYER)).toEqual([
      { term: 'Nível', value: '34', note: '12.340 pontos' },
      { term: 'Local', value: 'Rota 12', note: 'Posição atual' },
      { term: 'Pokédex', value: '2 capturados', note: '3 vistos' },
      { term: 'Agora', value: 'Em batalha', note: 'Contra o jogo' },
    ]);
    expect(heroStats(EMPTY_PLAYER)).toEqual([
      { term: 'Nível', value: '8', note: '0 pontos' },
      { term: 'Local', value: 'Sem local', note: 'Sem posição atual' },
      { term: 'Pokédex', value: '0 capturados', note: '0 vistos' },
      { term: 'Agora', value: 'Livre', note: 'Sem batalha nem encontro' },
    ]);
  });

  it('perfil e onboarding', () => {
    const lines = profileLines(FULL_PLAYER);
    expect(lines.map((line) => line.term)).toEqual([
      'Treinador',
      'Idioma',
      'Região de origem',
      'Cadastro',
      'Concluído em',
    ]);
    expect(lines.map((line) => line.value)).toEqual([
      'Aurora Vento',
      'Português do Brasil',
      'Kanto',
      'Concluído',
      expect.stringMatching(/^2 de ago\.? de 2026, \d{1,2}:05$/),
    ]);
    expect(profileLines(EMPTY_PLAYER).map((line) => line.value)).toEqual([
      'Dandara Onix',
      '—',
      '—',
      'Não começou',
      '—',
    ]);
  });

  it('atividade: o que, por quê e quando — nunca o sourceId', () => {
    const entries = activityEntries(FULL_PLAYER);
    expect(entries.map((entry) => [entry.what, entry.why])).toEqual([
      ['Mudança no dinheiro', 'Reembolso combinado'],
      ['Mudança na mochila', 'Sem motivo registrado'],
    ]);
    expect(JSON.stringify(entries)).not.toContain(FULL_PLAYER.recentActivity[1]?.sourceId ?? '!');
  });
});

describe('pokemonName (etapa 8, D9)', () => {
  it('sem apelido, a espécie pelo nome da Pokédex', () => {
    expect(pokemonName({ nickname: null, speciesSlug: 'mr-mime' })).toBe('Mr Mime');
    expect(pokemonName({ nickname: '  ', speciesSlug: 'ho-oh' })).toBe('Ho Oh');
    expect(pokemonName({ nickname: 'Faísca', speciesSlug: 'pikachu' })).toBe('Faísca');
  });
});

describe('effectEntries', () => {
  it('nomes humanos dos efeitos e em quem estão', () => {
    expect(effectEntries(FULL_PLAYER).map((e) => [e.name, e.on])).toEqual([
      ['Bônus leve de XP', 'No treinador'],
      ['Proteção de batalha', 'Em Folha 1'],
    ]);
  });
});
