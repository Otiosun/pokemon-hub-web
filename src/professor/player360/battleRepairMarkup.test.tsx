import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminBattleCorrection } from '../../features/admin/AdminBattleCorrection';
import { AdminRepairOperations } from '../../features/admin/AdminRepairOperations';
import { buildAdminRepairOperation } from '../../features/admin/adminRepairOperationWorkflow';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { BattleTab, CorrectionStatusOptions, correctionSummary } from './BattleTab';
import { EMPTY_PLAYER, FULL_PLAYER } from './player360Fixtures';
import { repairMessage, repairSummary, repairTarget } from './RepairTab';

const sources = import.meta.glob(
  [
    '/src/features/admin/AdminBattleCorrection.tsx',
    '/src/features/admin/AdminRepairOperations.tsx',
    '/src/features/admin/AdminPlayerDetailPage.tsx',
    '/src/professor/player360/BattleTab.tsx',
    '/src/professor/player360/RepairTab.tsx',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const correction = sources['/src/features/admin/AdminBattleCorrection.tsx'] ?? '';
const repair = sources['/src/features/admin/AdminRepairOperations.tsx'] ?? '';
const detailPage = sources['/src/features/admin/AdminPlayerDetailPage.tsx'] ?? '';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const MACHINE =
  /\b(PVP|PVE|IN_BATTLE|IN_PROGRESS|ACTIVE|BURN|POISON|BAD_POISON|PARALYSIS|SLEEP|FREEZE|UNCHANGED|CLEAR|HP)\b|subject-scoped|requestId|rev\.|\bv\d/;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const ALL = ['player.read', 'battle.correct_state', 'battle.force_cancel', 'encounter.force_close'];

type Battle = NonNullable<AdminPlayer360['activeBattle']>;
type Encounter = NonNullable<AdminPlayer360['activeEncounter']>;

const firstMon = FULL_PLAYER.pokemon[0] as AdminPlayer360['pokemon'][number];

const battle: Battle = {
  ...(FULL_PLAYER.activeBattle as Battle),
  turnNumber: 4,
  version: '7',
  participants: [
    {
      participantId: 'part-1',
      pokemonInstanceId: firstMon.id,
      level: 25,
      currentHp: 48,
      maxHp: 60,
      majorStatus: { key: 'BURN', counter: 3 },
      moves: [
        { slotNo: 1, ppCurrent: 20, maxPp: 35 },
        { slotNo: 2, ppCurrent: null, maxPp: null },
      ],
    },
    {
      participantId: 'part-2',
      pokemonInstanceId: null,
      level: 22,
      currentHp: 31,
      maxHp: 52,
      majorStatus: null,
      moves: [{ slotNo: 1, ppCurrent: 12, maxPp: 25 }],
    },
  ],
};

const encounter: Encounter = {
  id: 'enc-1',
  status: 'IN_PROGRESS',
  areaId: 'rota-12',
  revision: '3',
  createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-01T12:00:00.000Z',
};

const withMoves = {
  ...firstMon,
  moves: [
    {
      slotNo: 1,
      moveId: 'move-1',
      slug: 'vine-whip',
      ppCurrent: 20,
      learnedAt: '2026-11-01T12:00:00.000Z',
    },
  ],
};

const IN_BATTLE: AdminPlayer360 = {
  ...FULL_PLAYER,
  pokemon: [withMoves, ...FULL_PLAYER.pokemon.slice(1)],
  activeBattle: battle,
  activeEncounter: null,
};
const PVP: AdminPlayer360 = { ...IN_BATTLE, activeBattle: { ...battle, battleType: 'PVP' } };
const ENCOUNTER_IN_BATTLE: AdminPlayer360 = {
  ...IN_BATTLE,
  activeEncounter: { ...encounter, status: 'IN_BATTLE' },
};
const ONLY_ENCOUNTER: AdminPlayer360 = {
  ...IN_BATTLE,
  activeBattle: null,
  activeEncounter: encounter,
};

function battleTab(player: AdminPlayer360, capabilities: readonly string[] = ALL) {
  return renderToStaticMarkup(
    <BattleTab player={player}>
      <AdminBattleCorrection
        playerId={player.player.id}
        playerName="Aurora Vento"
        capabilities={capabilities}
        activeBattle={player.activeBattle}
        pokemon={player.pokemon}
        onApplied={() => undefined}
      />
    </BattleTab>,
  );
}

function repairTab(player: AdminPlayer360, capabilities: readonly string[] = ALL) {
  return renderToStaticMarkup(
    <AdminRepairOperations
      playerId={player.player.id}
      playerName="Aurora Vento"
      capabilities={capabilities}
      activeBattle={player.activeBattle}
      activeEncounter={player.activeEncounter}
      onApplied={() => undefined}
    />,
  );
}

describe('aba Batalha: o painel Agora', () => {
  it('em batalha: situação, tipo pelo battleTypeLabel e o turno', () => {
    const text = visible(battleTab(IN_BATTLE));
    expect(text).toContain('AGORA');
    expect(text).toContain('Em batalha');
    expect(text).toContain('Contra o jogo');
    expect(text).toContain('Turno 4');
    expect(visible(battleTab(PVP))).toContain('Contra jogador');
  });

  it('sem batalha: a frase, e o encontro quando há', () => {
    const empty = visible(battleTab(EMPTY_PLAYER));
    expect(empty).toContain('Nenhuma batalha agora.');
    expect(empty).not.toContain('CORRIGIR');
    const onlyEncounter = battleTab(ONLY_ENCOUNTER);
    expect(visible(onlyEncounter)).toContain('Nenhuma batalha agora.');
    expect(visible(onlyEncounter)).toContain('Em encontro');
    expect(onlyEncounter).not.toContain('<form');
  });
});

describe('aba Batalha: corrigir estado', () => {
  it('participante = nome, Nv. e PS; estados humanos com Não alterar e Limpar estado', () => {
    const html = battleTab(IN_BATTLE);
    const text = visible(html);
    expect(text).toContain('CORRIGIR ESTADO');
    expect(text).toContain('Folha 1 · Nv. 25 · PS 48/60');
    expect(text).toContain('Pokémon · Nv. 22 · PS 31/52');
    for (const label of ['Não alterar', 'Limpar estado', 'Queimado', 'Muito envenenado']) {
      expect(text).toContain(label);
    }
    expect(text).toContain('Vine whip · PP 20/35');
    expect(text).toContain('Golpe 2 · PP —/—');
    for (const label of ['PARTICIPANTE', 'NOVO PS', 'ESTADO', 'GOLPE / PP', 'MOTIVO']) {
      expect(text).toContain(label);
    }
    expect(html).toMatch(/<button[^>]*pd-btn-go[^>]*>[\s\S]*?CORRIGIR/);
  });

  it('estados: o código só como value= de <option>', () => {
    const html = renderToStaticMarkup(
      <select>
        <CorrectionStatusOptions />
      </select>,
    );
    expect(html).toContain('value="BAD_POISON"');
    expect(html).toContain('value="UNCHANGED"');
    expect(visible(html)).not.toMatch(MACHINE);
  });

  it('sem battle.correct_state: nenhum formulário de correção', () => {
    const html = battleTab(IN_BATTLE, ['player.read', 'battle.force_cancel']);
    expect(html).not.toContain('<form');
    expect(html).not.toContain('<button');
    expect(visible(html)).not.toContain('CORRIGIR');
    expect(visible(html)).toContain('Esta conta não pode corrigir o estado da batalha.');
  });

  it('PVP: o aviso, sem formulário e sem CORRIGIR', () => {
    const html = battleTab(PVP);
    const text = visible(html);
    expect(text).toContain('Batalha contra jogador: a correção por aqui não é permitida.');
    expect(html).not.toContain('<form');
    expect(text).not.toContain('CORRIGIR');
    expect(html).toMatch(/class="pd-warn"/);
  });

  it('o resumo da confirmação: antes → depois, sem códigos', () => {
    const lines = correctionSummary({
      participant: 'Folha 1 · Nv. 25 · PS 48/60',
      currentHp: 48,
      currentStatus: { key: 'BURN', counter: 3 },
      move: { name: 'Vine whip', ppCurrent: 20 },
      correction: {
        participantId: 'part-1',
        currentHp: 30,
        majorStatus: { key: 'SLEEP', counter: 2 },
        movePp: { slotNo: 1, ppCurrent: 10 },
      },
    });
    expect(lines).toEqual([
      { term: 'Participante', value: 'Folha 1 · Nv. 25 · PS 48/60' },
      { term: 'PS', value: '48 → 30' },
      { term: 'Estado', value: 'Queimado (contador 3) → Dormindo (contador 2)' },
      { term: 'PP', value: 'Vine whip: 20 → 10' },
    ]);
    const cleared = correctionSummary({
      participant: 'x',
      currentHp: 1,
      currentStatus: null,
      move: null,
      correction: { participantId: 'p', majorStatus: null },
    });
    expect(cleared).toContainEqual({ term: 'Estado', value: 'Sem estado → Sem estado' });
  });
});

describe('aba Reparos', () => {
  it('em batalha: CANCELAR BATALHA (danger) com o alvo humano', () => {
    const html = repairTab(IN_BATTLE);
    const text = visible(html);
    expect(text).toContain('CANCELAR BATALHA');
    expect(text).toContain('Batalha contra o jogo · turno 4');
    expect(html).toMatch(/<button[^>]*pd-btn-danger[^>]*>[\s\S]*?CANCELAR BATALHA/);
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
  });

  it('encontro em batalha com a batalha ativa: ENCERRAR ENCONTRO desabilitado e o aviso', () => {
    const html = repairTab(ENCOUNTER_IN_BATTLE, ['player.read', 'encounter.force_close']);
    const text = visible(html);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?ENCERRAR ENCONTRO/);
    expect(html).toMatch(/<button[^>]*pd-btn-danger/);
    expect(text).toContain('Cancele ou resolva a batalha antes de encerrar este encontro.');
    expect(html).toMatch(/class="pd-warn"/);
  });

  it('PVP: CANCELAR BATALHA desabilitado e o aviso', () => {
    const html = repairTab(PVP, ['player.read', 'battle.force_cancel']);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?CANCELAR BATALHA/);
    expect(visible(html)).toContain(
      'Batalha contra jogador: o cancelamento por aqui não é permitido.',
    );
  });

  it('os dois reparos quando há batalha e encontro', () => {
    const text = visible(repairTab(ENCOUNTER_IN_BATTLE));
    expect(text).toContain('CANCELAR BATALHA');
    expect(text).toContain('ENCERRAR ENCONTRO');
  });

  it('nada travado ou sem capacidade: a frase, nenhum botão', () => {
    for (const html of [
      repairTab(EMPTY_PLAYER),
      repairTab(IN_BATTLE, ['player.read', 'battle.correct_state']),
    ]) {
      expect(visible(html)).toContain('Nada travado para reparar.');
      expect(html).not.toContain('<button');
      expect(html).not.toContain('<form');
    }
  });

  it('alvo e resumo humanos', () => {
    expect(repairTarget('BATTLE_CANCEL', battle, null)).toBe('Batalha contra o jogo · turno 4');
    expect(repairTarget('ENCOUNTER_CLOSE', null, encounter)).toBe('Encontro em andamento');
    expect(repairTarget('ENCOUNTER_CLOSE', battle, { ...encounter, status: 'IN_BATTLE' })).toBe(
      'Encontro em batalha',
    );
    expect(repairSummary('BATTLE_CANCEL', battle, null)).toEqual([
      { term: 'Reparo', value: 'Cancelar a batalha' },
      { term: 'Alvo', value: 'Batalha contra o jogo · turno 4' },
    ]);
  });

  it('as mensagens do workflow (motor intocado) viram texto humano', () => {
    const base = {
      playerId: 'p',
      activeBattle: battle,
      activeEncounter: encounter,
      reason: 'motivo',
      requestId: 'r',
    };
    const results = [
      buildAdminRepairOperation({ ...base, action: 'BATTLE_CANCEL', reason: ' ' }),
      buildAdminRepairOperation({ ...base, action: 'BATTLE_CANCEL', activeBattle: null }),
      buildAdminRepairOperation({
        ...base,
        action: 'BATTLE_CANCEL',
        activeBattle: { ...battle, battleType: 'PVP' },
      }),
      buildAdminRepairOperation({
        ...base,
        action: 'BATTLE_CANCEL',
        activeBattle: { ...battle, status: 'FINISHED' },
      }),
      buildAdminRepairOperation({ ...base, action: 'ENCOUNTER_CLOSE', activeEncounter: null }),
      buildAdminRepairOperation({
        ...base,
        action: 'ENCOUNTER_CLOSE',
        activeEncounter: { ...encounter, status: 'IN_BATTLE' },
      }),
    ];
    const texts = results.map((result) => (result.ok ? '' : repairMessage(result.message)));
    expect(texts.every((text) => text.length > 0)).toBe(true);
    for (const text of texts) {
      expect(text, text).not.toMatch(/[A-Z]{2,}|_|subject|PVP/);
    }
    expect(texts[3]).toBe('Só uma batalha em andamento pode ser cancelada.');
    expect(repairMessage('Algo ACTIVE_X estranho')).toBe(
      'Não foi possível montar este reparo. Confira a ficha.',
    );
    // etapa 8, D14: uma frase nova do motor, mesmo sem cara de código, não passa crua
    expect(repairMessage('O reparo ficou para depois.')).toBe(
      'Não foi possível montar este reparo. Confira a ficha.',
    );
    expect(sources['/src/professor/player360/RepairTab.tsx']).not.toContain('MACHINE_LIKE');
  });
});

describe('Reparos: o botão bloqueado se lê (etapa 8, D14)', () => {
  const css =
    (
      import.meta.glob('/src/professor/admin.css', {
        query: '?raw',
        import: 'default',
        eager: true,
      }) as Record<string, string>
    )['/src/professor/admin.css'] ?? '';
  it('rótulo em --ink sobre o creme (10,4:1), borda tracejada; o hover não apaga', () => {
    expect(css).toMatch(
      /\.pd-btn\.pd-btn-danger:disabled \{[^}]*color: var\(--ink\);[^}]*border-style: dashed;/,
    );
    expect(css).toMatch(
      /@media \(hover: hover\) \{\s*\.pd-btn\.pd-btn-danger:disabled:hover \{[^}]*color: var\(--ink\);/,
    );
  });
});

describe('Batalha e Reparos: sem texto de máquina', () => {
  it('nenhum PVP, IN_BATTLE, subject-scoped, requestId, rev. nem UUID; textareas com 2000', () => {
    for (const html of [
      battleTab(IN_BATTLE),
      battleTab(PVP),
      repairTab(IN_BATTLE),
      repairTab(PVP),
      repairTab(ENCOUNTER_IN_BATTLE),
      repairTab(ONLY_ENCOUNTER),
    ]) {
      const text = visible(html);
      expect(text).not.toMatch(MACHINE);
      expect(text).not.toMatch(UUID);
      expect(html).not.toMatch(/PVP|IN_BATTLE|subject-scoped|requestId/);
      expect(html).not.toContain('role="status"');
      expect(html).not.toContain('aria-live');
      expect(html.match(/<textarea/g)?.length ?? 0).toBe(
        html.match(/maxLength="2000"/g)?.length ?? 0,
      );
    }
  });
});

const STRICT_PENDING =
  /^setPendingRequestId\((null\);|requestId\);|\(cur\) => \(cur === requestId \? nextRequestId\(requestId, outcome\) : cur\)\);)$/;

describe('Batalha e Reparos: contrato', () => {
  it('correção: mesma regra, mesma chamada, mesmo expectedRevision', () => {
    expect(correction.match(/battleCorrection\(/g)).toHaveLength(1);
    expect(correction.match(/runAdminRepairOperation\(/g)).toHaveLength(1);
    expect(correction).toContain("operationType: 'battle.correct_state'");
    expect(correction).toContain('battleId: activeBattle.id');
    expect(correction).toContain('...draft.correction');
    expect(correction).toContain('expectedRevision: activeBattle.version');
    expect(correction).toContain("capabilities.includes('battle.correct_state')");
  });

  it('reparos: o montador e o executor do workflow, a capacidade de hoje', () => {
    expect(repair.match(/buildAdminRepairOperation\(/g)).toHaveLength(1);
    expect(repair.match(/runAdminRepairOperation\(/g)).toHaveLength(1);
    expect(repair).toContain("capabilityForRepair('BATTLE_CANCEL')");
    expect(repair).toContain("capabilityForRepair('ENCOUNTER_CLOSE')");
    expect(repair).toContain('repairMessage(built.message)');
  });

  it('o ciclo do requestId nos dois: settle() funcional, zerado só por edição ou troca de alvo', () => {
    for (const code of [correction, repair]) {
      expect(code).toContain('pendingRequestId ?? crypto.randomUUID()');
      expect(code).toContain('nextRequestId(');
      expect(code).toContain(
        'setPendingRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur))',
      );
      const calls = code.match(/setPendingRequestId\([^;]*;/g) ?? [];
      expect(calls.length).toBeGreaterThan(2);
      for (const call of calls) expect(call).toMatch(STRICT_PENDING);
      expect(code).toContain("settle('network')");
      expect(code).not.toContain('requestId: crypto.randomUUID()');
    }
    // trocar o participante ou o reparo zera o pedido
    expect(correction).toMatch(/const switchParticipant = [\s\S]*?setPendingRequestId\(null\);/);
    expect(repair).toMatch(/const switchAction = [\s\S]*?setPendingRequestId\(null\);/);
  });

  it('a nova versão do alvo zera o pedido guardado, nunca durante o envio (sem a key de remontagem)', () => {
    expect(correction).toMatch(
      /if \(currentVersion !== fieldsVersion && !submitting\) \{[^}]*setPendingRequestId\(null\);[^}]*\}/,
    );
    expect(repair).toMatch(
      /if \(currentVersion !== targetVersion && !submitting\) \{[^}]*setPendingRequestId\(null\);[^}]*\}/,
    );
    expect(detailPage).not.toMatch(/<AdminRepairOperations\s+key=/);
  });

  it('a recarga fecha a confirmação aberta (etapa 8, D12)', () => {
    expect(correction).toMatch(
      /if \(currentVersion !== fieldsVersion && !submitting\) \{[^}]*setConfirm\(null\);/,
    );
    expect(repair).toMatch(
      /if \(currentVersion !== targetVersion && !submitting\) \{[^}]*setConfirm\(null\);/,
    );
  });

  it('outra batalha zera os campos da correção e o pedido (etapa 8, D13)', () => {
    const reset = correction.match(
      /if \(currentBattleId !== fieldsBattleId && !submitting\) \{([^}]*)\}/,
    )?.[1];
    expect(reset).toBeDefined();
    for (const call of [
      'setFieldsBattleId(currentBattleId);',
      "setParticipantId(participants[0]?.participantId ?? '');",
      "setHp('');",
      "setStatus('UNCHANGED');",
      "setStatusCounter('');",
      "setMoveSlot('');",
      "setMovePp('');",
      'setPendingRequestId(null);',
      'setConfirm(null);',
    ]) {
      expect(reset, call).toContain(call);
    }
    expect(correction).toContain('const currentBattleId = activeBattle?.id ?? null;');
  });

  it('confirmação: DeskConfirm com a trava em useRef; reparos com danger', () => {
    for (const code of [correction, repair]) {
      expect(code).toContain('<DeskConfirm');
      expect(code).toContain('createActionLatch()');
      expect(code).toMatch(/useRef<ActionLatch \| null>/);
      expect(code).toContain('onAnswer={');
    }
    expect(repair).toMatch(/<DeskConfirm[\s\S]*?\bdanger\b/);
    expect(repair).toContain('pd-btn pd-btn-danger');
  });

  it('campos só para ler durante o envio; o botão de envio sem disabled no envio', () => {
    for (const code of [correction, repair]) {
      expect(code).toContain('readOnly={submitting}');
      expect(code).toContain('aria-disabled={submitting}');
    }
    expect(correction).not.toMatch(/\sdisabled=/);
    // nos reparos, `disabled` só pelos dois bloqueios de hoje (o botão nunca recebe o foco de volta)
    expect(repair.match(/\sdisabled=\{blocked\}/g)).toHaveLength(1);
  });

  it('mensagens: aprovação sem operationId, recusa pelo rejectionText, nada de região viva', () => {
    for (const code of [correction, repair]) {
      expect(code).toContain('rejectionText(');
      expect(code).not.toContain('result.operationId');
      expect(code).not.toContain('rejeitad');
      expect(code).not.toContain('role="status"');
      expect(code).not.toContain('aria-live');
      expect(code).toContain('Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.');
    }
  });

  it('a ficha desenha as abas pelas peças novas; os painéis provisórios saíram', () => {
    expect(detailPage).toContain('<BattleTab player={shown}>');
    // etapa 8, D14: sem o invólucro fino; o painel de reparos vai direto na aba
    expect(detailPage).not.toContain('RepairTab');
    expect(sources['/src/professor/player360/RepairTab.tsx']).not.toContain('function RepairTab');
    expect(detailPage).not.toContain('interimPanels');
    expect(import.meta.glob('/src/professor/player360/interimPanels.tsx')).toEqual({});
  });
});
