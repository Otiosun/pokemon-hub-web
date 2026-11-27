import type { AdminBatchRewardExecution } from '../../features/admin/adminBatchRewardWorkflow';

/**
 * Regras e textos da página Recompensas em massa (/admin/rewards). As regras de capacidade são as de hoje, palavra
 * por palavra; os textos trocam o que era de máquina (códigos, "requestId", "preview") por frases comuns.
 */

export type RewardKind = 'PROGRESSION' | 'WALLET' | 'ITEM' | 'POKEDEX_SEEN';
export type RewardDirection = 'ADD' | 'REMOVE';

const KINDS: readonly { value: RewardKind; label: string; needs: readonly string[] }[] = [
  { value: 'PROGRESSION', label: 'PROGRESSÃO', needs: ['progression.adjust'] },
  { value: 'WALLET', label: 'DINHEIRO', needs: ['wallet.adjust', 'economy.read'] },
  { value: 'ITEM', label: 'ITEM', needs: ['inventory.adjust', 'inventory.read'] },
  {
    value: 'POKEDEX_SEEN',
    label: 'POKÉDEX · VISTO',
    needs: ['pokedex.seen.grant', 'pokedex.read'],
  },
];

/** Os tipos de recompensa que a sessão pode usar, na ordem de hoje. */
export function rewardKindsFor(
  capabilities: readonly string[],
): readonly { value: RewardKind; label: string }[] {
  return KINDS.filter((kind) => kind.needs.every((cap) => capabilities.includes(cap))).map(
    ({ value, label }) => ({ value, label }),
  );
}

/** A página abre com prévia + execução + leitura de jogadores e pelo menos um tipo (a regra de hoje). */
export function canUseBatch(capabilities: readonly string[]): boolean {
  return (
    capabilities.includes('batch.preview') &&
    capabilities.includes('batch.execute.low_risk') &&
    capabilities.includes('player.read') &&
    rewardKindsFor(capabilities).length > 0
  );
}

function count(n: number): string {
  return n.toLocaleString('pt-BR');
}

export function playersCount(n: number): string {
  return n === 1 ? '1 jogador' : `${count(n)} jogadores`;
}

export function chunksLine(chunks: number, size: number): string {
  if (chunks <= 0) return 'Nenhum lote';
  return `${count(chunks)} ${chunks === 1 ? 'lote' : 'lotes'} de até ${count(size)} jogadores`;
}

/**
 * O resultado do envio: quantos deram certo e quantos falharam. Os códigos de cada falha ficam fora da tela (decisão
 * 9 do plano); o detalhe mora na Auditoria.
 */
export function batchResultText(r: AdminBatchRewardExecution): string {
  if (r.failureCount === 0) {
    const updated = r.targetCount === 1 ? 'jogador atualizado' : 'jogadores atualizados';
    return `Concluído: ${count(r.successCount)} de ${count(r.targetCount)} ${updated}.`;
  }
  const ok =
    r.successCount === 0
      ? 'nenhum deu certo'
      : `${count(r.successCount)} ${r.successCount === 1 ? 'deu certo' : 'deram certo'}`;
  const bad = `${count(r.failureCount)} ${r.failureCount === 1 ? 'falhou' : 'falharam'}`;
  return `Concluído com falhas: ${ok} e ${bad}. O detalhe fica na Auditoria.`;
}

/** As frases de hoje para as recusas do lote (sem mudança). */
export function adminBatchErrorMessage(stage: 'preview' | 'execute', code: string): string {
  if (code === 'HTTP_404') {
    return 'A Central não encontrou a etapa seguinte da operação. Atualize a página e tente novamente.';
  }
  if (code === 'ADMIN_BATCH_UNEXPECTED_APPROVAL_GATE') {
    return 'Esta recompensa exige uma aprovação administrativa adicional.';
  }
  if (code === 'ADMIN_BATCH_INVALID_RESULT') {
    return 'A Central recebeu uma resposta inválida e não aplicou a recompensa.';
  }
  return stage === 'preview'
    ? 'Não foi possível preparar a revisão da recompensa.'
    : 'Não foi possível concluir a recompensa.';
}

const STALE = 'A revisão ficou velha. Prepare a revisão de novo antes de enviar.';

/** As mensagens do workflow (intocado) que falam de máquina, em texto comum. */
const PROBLEMS: Record<string, string> = {
  'Identificador de requisição inválido.':
    'Não foi possível montar o pedido. Atualize a página e tente de novo.',
  'Identificador de execução inválido.': STALE,
  'A revisão do preview é inválida.': STALE,
  'O tamanho do lote deve estar entre 1 e 100.':
    'Não foi possível dividir o envio em lotes. Atualize a página e tente de novo.',
};

const NEUTRAL_PROBLEM = 'Não foi possível preparar a recompensa. Confira os campos.';
const LOOKS_LIKE_CODE = /[A-Z]{2,}_[A-Z]|[a-z][A-Z]/;
const MACHINE_WORD = /requisi|preview|identificador|batch|chunk/i;

/** A mensagem de validação do workflow como aparece na tela: as humanas ficam, as de máquina viram frase comum. */
export function batchProblemText(message: string): string {
  const mapped = PROBLEMS[message];
  if (mapped) return mapped;
  return LOOKS_LIKE_CODE.test(message) || MACHINE_WORD.test(message) ? NEUTRAL_PROBLEM : message;
}

function amountLabel(raw: string): string {
  return /^\d+$/.test(raw) ? BigInt(raw).toLocaleString('pt-BR') : raw;
}

/** A recompensa como se lê na revisão e na confirmação: `+50 pontos de progressão`, `−2 × Poção`, `Visto · Pikachu`. */
export function rewardLine(input: {
  kind: RewardKind;
  direction: RewardDirection;
  amount: string;
  targetName: string;
  shiny: boolean;
}): string {
  if (input.kind === 'POKEDEX_SEEN') {
    return `${input.shiny ? 'Visto como shiny' : 'Visto'} · ${input.targetName}`;
  }
  const signed = `${input.direction === 'REMOVE' ? '−' : '+'}${amountLabel(input.amount)}`;
  if (input.kind === 'PROGRESSION') return `${signed} pontos de progressão`;
  if (input.kind === 'ITEM') return `${signed} × ${input.targetName}`;
  return `${signed} · ${input.targetName}`;
}

/**
 * A amostra da revisão por nome; quem não tem nome na lista carregada nunca aparece pelo ID. "Os outros" contam contra
 * o total real do lote (`total` = `targetCount`), não só contra a amostra.
 */
export function sampleNames(
  ids: readonly string[],
  players: readonly { playerId: string; trainerName: string | null }[],
  total: number,
): { names: string[]; others: number } {
  const names: string[] = [];
  for (const id of ids) {
    const found = players.find((player) => player.playerId === id);
    if (!found) continue;
    const name = found.trainerName?.trim() ?? '';
    names.push(name === '' ? 'Treinador sem nome' : name);
  }
  return { names, others: Math.max(0, total - names.length) };
}
