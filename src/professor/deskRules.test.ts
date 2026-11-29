import { describe, expect, it } from 'vitest';
import {
  adjustmentProblem,
  battleCorrection,
  contentDraftProblem,
  effectProblem,
  grantPokemonProblem,
  nextRequestId,
  reasonHint,
  teamSaveProblem,
} from './deskRules';

describe('nextRequestId', () => {
  it('reaproveita só depois de falha de rede', () => {
    expect(nextRequestId('a', 'network')).toBe('a');
    expect(nextRequestId('a', 'rejected')).toBeNull();
    expect(nextRequestId('a', 'success')).toBeNull();
    expect(nextRequestId('a', 'denied')).toBeNull();
    expect(nextRequestId(null, 'network')).toBeNull();
  });
});

describe('adjustmentProblem', () => {
  const base = {
    kind: 'PROGRESSION' as const,
    delta: '-20',
    reason: 'Correção',
    itemId: '',
    currencyId: '',
  };
  it('aceita delta inteiro com sinal negativo', () => {
    expect(adjustmentProblem(base)).toBeNull();
    expect(adjustmentProblem({ ...base, delta: ' 15 ' })).toBeNull();
  });
  it('recusa delta inválido (inclusive +50, como hoje)', () => {
    const text = 'Informe um delta inteiro diferente de zero.';
    for (const delta of ['0', '+50', 'abc', '']) {
      expect(adjustmentProblem({ ...base, delta })).toBe(text);
    }
  });
  it('exige motivo, item e carteira', () => {
    expect(adjustmentProblem({ ...base, reason: '   ' })).toBe(
      'O motivo administrativo é obrigatório.',
    );
    expect(adjustmentProblem({ ...base, kind: 'INVENTORY' })).toBe(
      'O jogador não possui item selecionável nesta ficha.',
    );
    expect(adjustmentProblem({ ...base, kind: 'INVENTORY', itemId: 'i' })).toBeNull();
    expect(adjustmentProblem({ ...base, kind: 'WALLET' })).toBe(
      'O jogador não possui carteira selecionável nesta ficha.',
    );
    expect(adjustmentProblem({ ...base, kind: 'WALLET', currencyId: 'c' })).toBeNull();
  });
});

describe('grantPokemonProblem', () => {
  const base = {
    formId: 'f',
    level: '5',
    placementKind: 'TEAM' as const,
    boxNo: '1',
    slotNo: '1',
    reason: 'Prêmio',
    occupied: [] as { kind: 'TEAM' | 'BOX'; boxNo: number | null; slotNo: number }[],
  };
  it('passa quando tudo está certo', () => {
    expect(grantPokemonProblem(base)).toBeNull();
  });
  it('percorre os ramos na ordem de hoje', () => {
    expect(grantPokemonProblem({ ...base, formId: '' })).toBe('Escolha o Pokémon.');
    expect(grantPokemonProblem({ ...base, level: '0' })).toBe('O nível deve estar entre 1 e 100.');
    expect(grantPokemonProblem({ ...base, level: '101' })).toBe(
      'O nível deve estar entre 1 e 100.',
    );
    expect(grantPokemonProblem({ ...base, slotNo: '0' })).toBe('Informe um espaço válido.');
    expect(grantPokemonProblem({ ...base, slotNo: '7' })).toBe('O Time tem espaços de 1 a 6.');
    expect(grantPokemonProblem({ ...base, placementKind: 'BOX', boxNo: '0' })).toBe(
      'Informe uma Box válida.',
    );
    expect(
      grantPokemonProblem({ ...base, occupied: [{ kind: 'TEAM', boxNo: null, slotNo: 1 }] }),
    ).toBe('Esse espaço já está ocupado.');
    expect(grantPokemonProblem({ ...base, reason: '  ' })).toBe('Informe o motivo da entrega.');
  });
  it('Box só colide na mesma Box e Box aceita espaço acima de 6', () => {
    const box = { ...base, placementKind: 'BOX' as const, boxNo: '2', slotNo: '9' };
    expect(grantPokemonProblem(box)).toBeNull();
    expect(
      grantPokemonProblem({ ...box, occupied: [{ kind: 'BOX', boxNo: 1, slotNo: 9 }] }),
    ).toBeNull();
    expect(grantPokemonProblem({ ...box, occupied: [{ kind: 'BOX', boxNo: 2, slotNo: 9 }] })).toBe(
      'Esse espaço já está ocupado.',
    );
  });
});

describe('effectProblem', () => {
  it('aplicar e remover', () => {
    expect(effectProblem({ pokemonId: '', effectId: 'e', reason: 'r', mode: 'apply' })).toBe(
      'Escolha um Pokémon e um efeito.',
    );
    expect(effectProblem({ pokemonId: 'p', effectId: '', reason: 'r', mode: 'remove' })).toBe(
      'Este Pokémon não possui efeito ativo selecionado.',
    );
    expect(effectProblem({ pokemonId: 'p', effectId: 'e', reason: ' ', mode: 'apply' })).toBe(
      'Informe o motivo da alteração.',
    );
    expect(
      effectProblem({ pokemonId: 'p', effectId: 'e', reason: 'r', mode: 'remove' }),
    ).toBeNull();
  });
});

describe('battleCorrection', () => {
  const participant = {
    participantId: 'part-1',
    maxHp: 50,
    moves: [
      { slotNo: 1, maxPp: 10 },
      { slotNo: 2, maxPp: null },
    ],
  };
  const base = {
    battleType: 'WILD',
    participant,
    hp: '',
    status: 'UNCHANGED',
    statusCounter: '',
    moveSlot: '',
    movePp: '',
    reason: 'Correção',
  };
  const fail = (patch: Partial<typeof base>, message: string) =>
    expect(battleCorrection({ ...base, ...patch })).toEqual({ ok: false, message });

  it('recusa PVP, sem participante e sem motivo', () => {
    fail({ battleType: 'PVP' }, 'Correção não é permitida em batalha contra jogador.');
    expect(battleCorrection({ ...base, participant: undefined })).toEqual({
      ok: false,
      message: 'Escolha um participante da batalha.',
    });
    fail({ reason: ' ' }, 'Informe o motivo da correção.');
  });
  it('limites de HP, contador e PP', () => {
    fail({ hp: '0' }, 'O PS deve ficar entre 1 e 50.');
    fail({ hp: '51' }, 'O PS deve ficar entre 1 e 50.');
    fail({ status: 'BURN', statusCounter: '16' }, 'O contador do estado deve ficar entre 0 e 15.');
    fail({ moveSlot: '1', movePp: '11' }, 'Informe um PP válido para o golpe selecionado.');
    fail({ moveSlot: '3', movePp: '1' }, 'Informe um PP válido para o golpe selecionado.');
    fail({}, 'Escolha pelo menos uma correção: PS, estado ou PP.');
  });
  it('PP sem máximo vai até 99', () => {
    expect(battleCorrection({ ...base, moveSlot: '2', movePp: '99' })).toEqual({
      ok: true,
      correction: { participantId: 'part-1', movePp: { slotNo: 2, ppCurrent: 99 } },
    });
  });
  it('caso ok com HP e status', () => {
    expect(battleCorrection({ ...base, hp: '30', status: 'BURN' })).toEqual({
      ok: true,
      correction: {
        participantId: 'part-1',
        currentHp: 30,
        majorStatus: { key: 'BURN', counter: null },
      },
    });
    expect(battleCorrection({ ...base, status: 'CLEAR' })).toEqual({
      ok: true,
      correction: { participantId: 'part-1', majorStatus: null },
    });
  });
});

describe('contentDraftProblem', () => {
  const base = {
    releaseStatus: 'DRAFT',
    action: 'CREATE' as 'CREATE' | 'REPLACE' | 'DEACTIVATE',
    resourceId: '',
    json: '{"name":"x"}',
    reason: 'Ajuste',
  };
  const id = '11111111-1111-4111-8111-111111111111';
  it('só em release de rascunho', () => {
    expect(contentDraftProblem({ ...base, releaseStatus: 'PUBLISHED' })).toEqual({
      ok: false,
      message: 'Só é possível editar uma versão em rascunho.',
    });
  });
  it('motivo e ID de recurso', () => {
    expect(contentDraftProblem({ ...base, reason: ' ' })).toEqual({
      ok: false,
      message: 'Informe o motivo da alteração.',
    });
    expect(contentDraftProblem({ ...base, action: 'REPLACE', resourceId: 'curto' })).toEqual({
      ok: false,
      message: 'Selecione/informe um ID de recurso válido.',
    });
  });
  it('JSON precisa ser objeto', () => {
    for (const json of ['[]', '{nope', 'null', '']) {
      expect(contentDraftProblem({ ...base, json })).toEqual({
        ok: false,
        message: 'Os campos avançados não formam um objeto JSON válido.',
      });
    }
  });
  it('casos ok', () => {
    expect(contentDraftProblem(base)).toEqual({ ok: true, body: { name: 'x' } });
    expect(contentDraftProblem({ ...base, action: 'REPLACE', resourceId: id })).toEqual({
      ok: true,
      body: { name: 'x' },
    });
    expect(
      contentDraftProblem({ ...base, action: 'DEACTIVATE', resourceId: id, json: '' }),
    ).toEqual({ ok: true, body: {} });
  });
});

describe('teamSaveProblem e reasonHint', () => {
  it('protege donos e exige motivo', () => {
    expect(teamSaveProblem({ selectedOwner: true, reason: 'x' })).toBe('Donos são protegidos.');
    expect(teamSaveProblem({ selectedOwner: false, reason: '  ' })).toBe(
      'Informe o motivo da alteração.',
    );
    expect(teamSaveProblem({ selectedOwner: null, reason: 'x' })).toBe(
      'Selecione uma pessoa da equipe.',
    );
    expect(teamSaveProblem({ selectedOwner: false, reason: 'x' })).toBeNull();
  });
  it('dica do motivo', () => {
    expect(reasonHint('abc', 8, 400)).toBe('Mínimo de 8 caracteres · 3/8');
    expect(reasonHint('a'.repeat(42), 8, 400)).toBe('42/400');
    // com mínimo 1, só o contador (nada de "Mínimo de 1 caractere · 0/1")
    expect(reasonHint('', 1, 2000)).toBe('0/2000');
    expect(reasonHint('x', 1, 2000)).toBe('1/2000');
  });
});

describe('nenhuma mensagem tem texto de máquina', () => {
  it('varre todos os ramos de recusa', () => {
    const adj = {
      kind: 'PROGRESSION' as const,
      delta: '1',
      reason: 'r',
      itemId: '',
      currencyId: '',
    };
    const grant = {
      formId: 'f',
      level: '5',
      placementKind: 'TEAM' as const,
      boxNo: '1',
      slotNo: '1',
      reason: 'r',
      occupied: [] as { kind: 'TEAM' | 'BOX'; boxNo: number | null; slotNo: number }[],
    };
    const participant = { participantId: 'p', maxHp: 50, moves: [{ slotNo: 1, maxPp: 10 }] };
    const battle = {
      battleType: 'WILD',
      participant,
      hp: '',
      status: 'UNCHANGED',
      statusCounter: '',
      moveSlot: '',
      movePp: '',
      reason: 'r',
    };
    const content = {
      releaseStatus: 'DRAFT',
      action: 'CREATE' as 'CREATE' | 'REPLACE' | 'DEACTIVATE',
      resourceId: '',
      json: '{}',
      reason: 'r',
    };
    const texts: (string | null)[] = [
      adjustmentProblem({ ...adj, delta: '0' }),
      adjustmentProblem({ ...adj, reason: '' }),
      adjustmentProblem({ ...adj, kind: 'INVENTORY' }),
      adjustmentProblem({ ...adj, kind: 'WALLET' }),
      grantPokemonProblem({ ...grant, formId: '' }),
      grantPokemonProblem({ ...grant, level: '0' }),
      grantPokemonProblem({ ...grant, slotNo: '0' }),
      grantPokemonProblem({ ...grant, slotNo: '7' }),
      grantPokemonProblem({ ...grant, placementKind: 'BOX', boxNo: '0' }),
      grantPokemonProblem({ ...grant, occupied: [{ kind: 'TEAM', boxNo: null, slotNo: 1 }] }),
      grantPokemonProblem({ ...grant, reason: '' }),
      effectProblem({ pokemonId: '', effectId: '', reason: '', mode: 'apply' }),
      effectProblem({ pokemonId: '', effectId: '', reason: '', mode: 'remove' }),
      effectProblem({ pokemonId: 'p', effectId: 'e', reason: '', mode: 'apply' }),
      teamSaveProblem({ selectedOwner: true, reason: 'x' }),
      teamSaveProblem({ selectedOwner: false, reason: '' }),
      reasonHint('abc', 8, 400),
      reasonHint('a'.repeat(42), 8, 400),
    ];
    const failures = [
      battleCorrection({ ...battle, battleType: 'PVP' }),
      battleCorrection({ ...battle, participant: undefined }),
      battleCorrection({ ...battle, reason: '' }),
      battleCorrection({ ...battle, hp: '0' }),
      battleCorrection({ ...battle, status: 'BURN', statusCounter: '99' }),
      battleCorrection({ ...battle, moveSlot: '1', movePp: '99' }),
      battleCorrection({ ...battle }),
      contentDraftProblem({ ...content, releaseStatus: 'PUBLISHED' }),
      contentDraftProblem({ ...content, reason: '' }),
      contentDraftProblem({ ...content, action: 'REPLACE', resourceId: 'x' }),
      contentDraftProblem({ ...content, json: '[]' }),
    ];
    for (const result of failures) {
      expect(result.ok).toBe(false);
      if (!result.ok) texts.push(result.message);
    }
    const banned = /_|PVP|DRAFT|wallet|subject|release|\bslots?\b|\bHP\b|\bstatus\b|[0-9a-f]{8}-/i;
    for (const text of texts) {
      if (text === null) continue;
      expect(text, text).not.toMatch(banned);
    }
    expect(texts.filter((text) => text !== null).length).toBeGreaterThan(25);
  });
});
