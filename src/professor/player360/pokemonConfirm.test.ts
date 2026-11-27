import { describe, expect, it } from 'vitest';
import type { AdminPokemonOperationFields } from '../../features/admin/adminPokemonOperationWorkflow';
import type { AdminPlayerPokemon } from '../../player-api/playerPortalAdminPlayersClient';
import { FULL_PLAYER } from './player360Fixtures';
import {
  actionAfterSuccess,
  formOptionLabel,
  grantSummary,
  monLine,
  monName,
  monSprite,
  operationDoneText,
  operationSubject,
  operationSummary,
  operationTitle,
} from './pokemonConfirm';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const folha = FULL_PLAYER.pokemon[0] as AdminPlayerPokemon;
const semApelido = FULL_PLAYER.pokemon[2] as AdminPlayerPokemon;

const FIELDS: AdminPokemonOperationFields = {
  placementKind: 'BOX',
  boxNo: '2',
  slotNo: '7',
  level: '12',
  xp: '1500',
  currentHp: '25',
  majorStatus: 'BURN',
  statusCounter: '3',
};

const text = (lines: { term: string; value: string }[]) =>
  lines.map((line) => `${line.term}: ${line.value}`).join('\n');

describe('grantSummary: o resumo da entrega (o que o window.confirm de hoje mostrava)', () => {
  const base = {
    formName: 'Nº 25 · Pikachu',
    level: 5,
    nickname: '',
    shiny: false,
    gender: '',
    natureName: null,
    abilityName: null,
    destination: 'Time · espaço 2',
  };

  it('as 8 linhas de dados de hoje, na mesma ordem (o motivo vai na caixa do diálogo: é a 9ª)', () => {
    const lines = grantSummary(base);
    expect(lines.map((line) => line.term)).toEqual([
      'Pokémon',
      'Nível',
      'Apelido',
      'Shiny',
      'Gênero',
      'Natureza',
      'Habilidade',
      'Destino',
    ]);
  });

  it('vazios em português: sem apelido, automático, automática', () => {
    const lines = text(grantSummary(base));
    expect(lines).toContain('Apelido: sem apelido');
    expect(lines).toContain('Shiny: não');
    expect(lines).toContain('Gênero: automático');
    expect(lines).toContain('Natureza: automática');
    expect(lines).toContain('Habilidade: automática');
    expect(lines).toContain('Destino: Time · espaço 2');
    expect(lines).toContain('Nível: 5');
  });

  it('preenchido: os nomes legíveis, nunca o slug nem o código do gênero', () => {
    const lines = text(
      grantSummary({
        ...base,
        nickname: '  Faísca  ',
        shiny: true,
        gender: 'GENDERLESS',
        natureName: 'Hardy',
        abilityName: 'Static',
      }),
    );
    expect(lines).toContain('Apelido: Faísca');
    expect(lines).toContain('Shiny: sim');
    expect(lines).toContain('Gênero: Sem gênero');
    expect(lines).toContain('Natureza: Hardy');
    expect(lines).toContain('Habilidade: Static');
    expect(lines).not.toContain('GENDERLESS');
    expect(text(grantSummary({ ...base, gender: 'F' }))).toContain('Gênero: Feminino');
    expect(text(grantSummary({ ...base, gender: 'M' }))).toContain('Gênero: Masculino');
  });
});

describe('operationSummary: o resumo da manutenção', () => {
  it('ARQUIVAR cita o nome, onde está e o destino (o arquivo)', () => {
    const lines = text(operationSummary('ARCHIVE', folha, FIELDS));
    expect(lines).toContain('Pokémon: Folha 1 · Nº 1 · Nv. 11');
    expect(lines).toContain('Operação: Arquivar');
    expect(lines).toContain('Agora: Time · espaço 1');
    expect(lines).toContain('Destino: Arquivo (sai do Time e da Box)');
  });

  it('TIME / BOX: de onde e para onde, em texto humano', () => {
    const lines = text(operationSummary('ROSTER', folha, FIELDS));
    expect(lines).toContain('Agora: Time · espaço 1');
    expect(lines).toContain('Destino: Box 2 · espaço 7');
    const team = text(
      operationSummary('ROSTER', folha, { ...FIELDS, placementKind: 'TEAM', slotNo: '3' }),
    );
    expect(team).toContain('Destino: Time · espaço 3');
  });

  it('NÍVEL / XP, PS e ESTADO: o antes e o depois, sem código', () => {
    const progress = text(operationSummary('PROGRESS', folha, FIELDS));
    expect(progress).toContain('Nível: 11 → 12');
    expect(progress).toContain('XP: 100 → 1.500');
    expect(text(operationSummary('HP', folha, FIELDS))).toContain('PS: 30 → 25');
    const status = text(operationSummary('STATUS', folha, FIELDS));
    expect(status).toContain('Estado: Queimado');
    expect(status).toContain('Contador: 3');
    expect(status).not.toContain('BURN');
    const clear = text(
      operationSummary('STATUS', folha, { ...FIELDS, majorStatus: '', statusCounter: '' }),
    );
    expect(clear).toContain('Estado: Sem estado (limpar)');
    expect(clear).not.toContain('Contador');
  });

  it('nenhuma linha leva UUID, revisão ou enum cru', () => {
    for (const action of ['ROSTER', 'PROGRESS', 'HP', 'STATUS', 'ARCHIVE'] as const) {
      const lines = text(operationSummary(action, folha, FIELDS));
      expect(lines).not.toMatch(UUID);
      expect(lines).not.toMatch(/rev|TEAM|BOX\b|ACTIVE/);
    }
  });

  it('o título é o verbo em placa (maiúsculas, até 4 palavras); os nomes vão na linha de baixo', () => {
    expect(operationTitle('ARCHIVE')).toBe('ARQUIVAR POKéMON');
    expect(operationTitle('ROSTER')).toBe('MOVER POKéMON');
    expect(operationTitle('HP')).toBe('CORRIGIR POKéMON');
    for (const action of ['ROSTER', 'PROGRESS', 'HP', 'STATUS', 'ARCHIVE'] as const) {
      const title = operationTitle(action);
      expect(title.replaceAll('é', '')).toBe(title.replaceAll('é', '').toLocaleUpperCase('pt-BR'));
      expect(title.split(' ').length).toBeLessThanOrEqual(4);
    }
    expect(operationSubject(folha, 'Aurora Vento')).toBe('Folha 1 de Aurora Vento');
  });

  it('o sucesso diz o que aconteceu, com o nome do Pokémon', () => {
    expect(operationDoneText('ARCHIVE', folha)).toBe('Pokémon Folha 1 arquivado.');
    expect(operationDoneText('ROSTER', folha)).toBe('Folha 1 mudou de lugar.');
    expect(operationDoneText('PROGRESS', folha)).toBe('Nível e XP de Folha 1 corrigidos.');
    expect(operationDoneText('HP', folha)).toBe('PS de Folha 1 corrigido.');
    expect(operationDoneText('STATUS', folha)).toBe('Estado de Folha 1 corrigido.');
  });

  it('depois de arquivar, a ação volta para a primeira que não arquiva', () => {
    expect(actionAfterSuccess('ARCHIVE', ['ROSTER', 'HP', 'ARCHIVE'])).toBe('ROSTER');
    expect(actionAfterSuccess('ARCHIVE', ['ARCHIVE'])).toBe('ARCHIVE');
    expect(actionAfterSuccess('HP', ['ROSTER', 'HP', 'ARCHIVE'])).toBe('HP');
  });
});

describe('nomes, formas e sprite', () => {
  it('nome = apelido ou a espécie legível; a linha tem Nº e Nv. sem zero à esquerda', () => {
    expect(monName(folha)).toBe('Folha 1');
    expect(monName(semApelido)).toBe('Bulbasaur');
    expect(monName({ nickname: '   ', speciesSlug: 'mr-mime' })).toBe('Mr Mime');
    expect(monLine(semApelido)).toBe('Bulbasaur · Nº 1 · Nv. 13');
  });

  it('a forma padrão não ganha sufixo; as outras, o nome legível (nunca o slug)', () => {
    const form = {
      formId: 'f',
      speciesId: 's',
      nationalDex: 25,
      speciesSlug: 'pikachu',
      displayName: 'Pikachu',
      abilityIds: [],
    };
    expect(formOptionLabel({ ...form, formSlug: 'default' })).toBe('Nº 25 · Pikachu');
    expect(formOptionLabel({ ...form, formSlug: 'pikachu' })).toBe('Nº 25 · Pikachu');
    expect(formOptionLabel({ ...form, formSlug: 'pikachu-default' })).toBe('Nº 25 · Pikachu');
    expect(formOptionLabel({ ...form, formSlug: 'pikachu-alola-cap' })).toBe(
      'Nº 25 · Pikachu · Alola cap',
    );
  });

  it('o sprite da forma padrão usa a espécie (a camada visual só desenha a forma base)', () => {
    expect(monSprite(folha)).toEqual({
      dex: 1,
      shiny: false,
      formSlug: 'bulbasaur',
      speciesSlug: 'bulbasaur',
    });
    expect(monSprite({ ...folha, formSlug: 'bulbasaur-gmax' }).formSlug).toBe('bulbasaur-gmax');
  });
});
