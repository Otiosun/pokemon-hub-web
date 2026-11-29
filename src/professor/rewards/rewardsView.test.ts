import { describe, expect, it } from 'vitest';
import type { AdminBatchRewardExecution } from '../../features/admin/adminBatchRewardWorkflow';
import {
  adminBatchErrorMessage,
  batchProblemText,
  batchResultText,
  canUseBatch,
  chunksLine,
  playersCount,
  rewardKindsFor,
  rewardLine,
  sampleNames,
} from './rewardsView';

const workflowSources = import.meta.glob('/src/features/admin/adminBatchRewardWorkflow.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const workflow = workflowSources['/src/features/admin/adminBatchRewardWorkflow.ts'] ?? '';

const BATCH = ['batch.preview', 'batch.execute.low_risk', 'player.read'];
const MACHINE = /requisi|preview|requestId|identificador|chunk|batch|[A-Z]{2,}_[A-Z]/i;

function execution(successCount: number, failureCount: number): AdminBatchRewardExecution {
  return {
    batchId: 'ab000000-0000-4000-8000-000000000002',
    status: failureCount === 0 ? 'COMPLETED' : 'COMPLETED_WITH_ERRORS',
    targetCount: successCount + failureCount,
    successCount,
    failureCount,
    checkpointOrdinal: 1,
    revision: '2',
    replayed: false,
    failures: Array.from({ length: failureCount }, () => ({ errorCode: 'PLAYER_ARCHIVED' })),
  };
}

describe('rewardKindsFor: a regra de hoje, por capacidade', () => {
  const values = (caps: readonly string[]) => rewardKindsFor(caps).map((kind) => kind.value);

  it('cada tipo pede a sua dupla de capacidades', () => {
    expect(values([])).toEqual([]);
    expect(values(['progression.adjust'])).toEqual(['PROGRESSION']);
    expect(values(['wallet.adjust'])).toEqual([]);
    expect(values(['economy.read'])).toEqual([]);
    expect(values(['wallet.adjust', 'economy.read'])).toEqual(['WALLET']);
    expect(values(['inventory.adjust'])).toEqual([]);
    expect(values(['inventory.adjust', 'inventory.read'])).toEqual(['ITEM']);
    expect(values(['pokedex.seen.grant'])).toEqual([]);
    expect(values(['pokedex.seen.grant', 'pokedex.read'])).toEqual(['POKEDEX_SEEN']);
  });

  it('todos, na ordem de hoje, com os rótulos de hoje', () => {
    expect(
      rewardKindsFor([
        'pokedex.read',
        'pokedex.seen.grant',
        'inventory.read',
        'inventory.adjust',
        'economy.read',
        'wallet.adjust',
        'progression.adjust',
      ]),
    ).toEqual([
      { value: 'PROGRESSION', label: 'PROGRESSÃO' },
      { value: 'WALLET', label: 'DINHEIRO' },
      { value: 'ITEM', label: 'ITEM' },
      { value: 'POKEDEX_SEEN', label: 'POKÉDEX · VISTO' },
    ]);
  });
});

describe('canUseBatch: prévia + execução + leitura + algum tipo', () => {
  it('a equipe do servidor falso entra', () => {
    expect(canUseBatch([...BATCH, 'progression.adjust'])).toBe(true);
    expect(canUseBatch([...BATCH, 'wallet.adjust', 'economy.read'])).toBe(true);
  });

  it('falta qualquer peça: fica de fora', () => {
    expect(canUseBatch(BATCH)).toBe(false);
    expect(canUseBatch([...BATCH, 'wallet.adjust'])).toBe(false);
    for (const missing of BATCH) {
      expect(canUseBatch([...BATCH.filter((cap) => cap !== missing), 'progression.adjust'])).toBe(
        false,
      );
    }
    expect(canUseBatch(['player.read'])).toBe(false);
  });
});

describe('batchResultText: quantos deram certo e quantos falharam, sem códigos', () => {
  it('tudo certo', () => {
    expect(batchResultText(execution(3, 0))).toBe('Concluído: 3 de 3 jogadores atualizados.');
    expect(batchResultText(execution(1, 0))).toBe('Concluído: 1 de 1 jogador atualizado.');
  });

  it('com falhas: os números e a Auditoria', () => {
    expect(batchResultText(execution(2, 1))).toBe(
      'Concluído com falhas: 2 deram certo e 1 falhou. O detalhe fica na Auditoria.',
    );
    expect(batchResultText(execution(1, 2))).toBe(
      'Concluído com falhas: 1 deu certo e 2 falharam. O detalhe fica na Auditoria.',
    );
    expect(batchResultText(execution(0, 3))).toBe(
      'Concluído com falhas: nenhum deu certo e 3 falharam. O detalhe fica na Auditoria.',
    );
  });

  it('nada de código, sublinhado nem ×', () => {
    for (const [ok, bad] of [
      [3, 0],
      [2, 1],
      [0, 4],
      [10, 10],
    ] as const) {
      const text = batchResultText(execution(ok, bad));
      expect(text).not.toContain('_');
      expect(text).not.toContain('×');
      expect(text).not.toContain('PLAYER');
    }
  });
});

describe('mensagens do lote', () => {
  it('adminBatchErrorMessage: as frases de hoje', () => {
    expect(adminBatchErrorMessage('preview', 'HTTP_404')).toBe(
      'A Central não encontrou a etapa seguinte da operação. Atualize a página e tente novamente.',
    );
    expect(adminBatchErrorMessage('execute', 'ADMIN_BATCH_UNEXPECTED_APPROVAL_GATE')).toBe(
      'Esta recompensa exige uma aprovação administrativa adicional.',
    );
    expect(adminBatchErrorMessage('preview', 'ADMIN_BATCH_INVALID_RESULT')).toBe(
      'A Central recebeu uma resposta inválida e não aplicou a recompensa.',
    );
    expect(adminBatchErrorMessage('preview', 'QUALQUER')).toBe(
      'Não foi possível preparar a revisão da recompensa.',
    );
    expect(adminBatchErrorMessage('execute', 'QUALQUER')).toBe(
      'Não foi possível concluir a recompensa.',
    );
  });

  it('varredura: toda mensagem do workflow vira texto humano', () => {
    const messages = [...workflow.matchAll(/message: '([^']+)'/g)].map((m) => m[1] ?? '');
    expect(messages.length).toBeGreaterThanOrEqual(10);
    for (const message of messages) {
      const text = batchProblemText(message);
      expect(text, message).not.toMatch(MACHINE);
      expect(text.length).toBeGreaterThan(8);
    }
  });

  it('as frases que já são humanas ficam como estão', () => {
    expect(batchProblemText('Selecione pelo menos um jogador.')).toBe(
      'Selecione pelo menos um jogador.',
    );
    expect(batchProblemText('Informe uma quantidade inteira maior que zero.')).toBe(
      'Informe uma quantidade inteira maior que zero.',
    );
  });

  it('mensagem desconhecida com cara de código vira uma frase neutra', () => {
    expect(batchProblemText('BATCH_SELECTOR_INVALID')).not.toMatch(MACHINE);
    expect(batchProblemText('chunkSize inválido')).not.toMatch(MACHINE);
  });
});

describe('linhas da revisão', () => {
  it('jogadores e lotes, sem zero à esquerda', () => {
    expect(playersCount(1)).toBe('1 jogador');
    expect(playersCount(0)).toBe('0 jogadores');
    expect(playersCount(1200)).toBe('1.200 jogadores');
    expect(chunksLine(1, 25)).toBe('1 lote de até 25 jogadores');
    expect(chunksLine(3, 25)).toBe('3 lotes de até 25 jogadores');
    expect(chunksLine(0, 25)).toBe('Nenhum lote');
  });

  it('a recompensa como se lê', () => {
    const base = { amount: '50', targetName: '', shiny: false } as const;
    expect(rewardLine({ ...base, kind: 'PROGRESSION', direction: 'ADD' })).toBe(
      '+50 pontos de progressão',
    );
    expect(rewardLine({ ...base, kind: 'PROGRESSION', direction: 'REMOVE' })).toBe(
      '−50 pontos de progressão',
    );
    expect(
      rewardLine({
        ...base,
        kind: 'WALLET',
        direction: 'ADD',
        amount: '1500',
        targetName: 'Moedas',
      }),
    ).toBe('+1.500 · Moedas');
    expect(
      rewardLine({ ...base, kind: 'ITEM', direction: 'REMOVE', amount: '2', targetName: 'Poção' }),
    ).toBe('−2 × Poção');
    expect(
      rewardLine({ ...base, kind: 'POKEDEX_SEEN', direction: 'ADD', targetName: 'Pikachu' }),
    ).toBe('Visto · Pikachu');
    expect(
      rewardLine({
        ...base,
        kind: 'POKEDEX_SEEN',
        direction: 'REMOVE',
        targetName: 'Pikachu',
        shiny: true,
      }),
    ).toBe('Visto como shiny · Pikachu');
  });

  it('amostra por nome; "os outros" contam contra o total real, nunca o ID', () => {
    const players = [
      { playerId: 'a', trainerName: 'Aurora Vento' },
      { playerId: 'b', trainerName: null },
    ];
    // 4 ids na amostra, 2 com nome na lista, 120 no total: os outros são 118
    expect(sampleNames(['a', 'b', 'c', 'd'], players, 120)).toEqual({
      names: ['Aurora Vento', 'Treinador sem nome'],
      others: 118,
    });
    expect(sampleNames(['a', 'b'], players, 2)).toEqual({
      names: ['Aurora Vento', 'Treinador sem nome'],
      others: 0,
    });
    expect(sampleNames([], players, 5)).toEqual({ names: [], others: 5 });
    expect(sampleNames([], players, 0)).toEqual({ names: [], others: 0 });
  });
});
