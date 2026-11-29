import type {
  AdminAuditEntry,
  AdminAuditStatus,
} from '../../player-api/playerPortalAdminAuditClient';

/*
 * Os rótulos da Auditoria (os de hoje, com "release" → "versão" e "draft" → "rascunho"), mais os tipos de operação
 * que os workflows da Central mandam. Um tipo desconhecido vira um texto neutro: a chave nunca aparece.
 */
const OPERATION_LABELS: Record<string, string> = {
  'inventory.adjust': 'Ajuste de item',
  'wallet.adjust': 'Ajuste de dinheiro',
  'progression.adjust': 'Ajuste de progressão',
  'pokedex.seen.grant': 'Registro de Pokémon visto',
  'pokedex.correct': 'Correção de Pokédex',
  'pokemon.create': 'Criação de Pokémon',
  'pokemon.edit.basic': 'Edição básica de Pokémon',
  'pokemon.edit.mechanics': 'Edição mecânica de Pokémon',
  'pokemon.moves.edit': 'Edição de golpes',
  'pokemon.training.edit': 'Edição de treino',
  'pokemon.ability.edit': 'Edição de habilidade',
  'pokemon.archive_remove': 'Arquivamento de Pokémon',
  'battle.correct_state': 'Correção de batalha',
  'battle.force_cancel': 'Cancelamento de batalha',
  'encounter.force_close': 'Encerramento de encontro',
  'content.draft.create': 'Criação de conteúdo no rascunho',
  'content.draft.replace': 'Troca de conteúdo no rascunho',
  'content.draft.deactivate': 'Desativação de conteúdo no rascunho',
  'content.release.validate': 'Validação de versão',
  'content.release.publish': 'Publicação de versão',
  'admin.role.assign': 'Alteração de função administrativa',
  // os tipos que os workflows da Central mandam (Player 360, reparos e lote)
  'pokemon.roster.move': 'Troca de lugar no Time ou na Box',
  'pokemon.progress.correct': 'Correção de nível de Pokémon',
  'pokemon.hp.correct': 'Correção de HP de Pokémon',
  'pokemon.status.correct': 'Correção de condição de Pokémon',
  'pokemon.archive': 'Arquivamento de Pokémon',
  'pokemon.effect.apply': 'Aplicação de efeito em Pokémon',
  'pokemon.effect.remove': 'Remoção de efeito de Pokémon',
  'encounter.close': 'Encerramento de encontro',
  'batch.preview': 'Prévia de recompensas em massa',
  'batch.execute.low_risk': 'Envio de recompensas em massa',
  'player.adjust.wallet': 'Ajuste de dinheiro',
  'player.adjust.inventory': 'Ajuste de item',
  'team.capabilities.replace': 'Troca de poderes da equipe',
};

export const STATUS_LABELS: Record<AdminAuditStatus, string> = {
  DRAFT: 'RASCUNHO',
  VALIDATED: 'VALIDADO',
  SIMULATED: 'SIMULADO',
  PENDING_CONFIRMATION: 'AGUARDANDO CONFIRMAÇÃO',
  PENDING_APPROVAL: 'AGUARDANDO APROVAÇÃO',
  READY: 'PRONTO',
  APPLIED: 'APLICADO',
  REJECTED: 'REJEITADO',
  FAILED: 'FALHOU',
  COMPENSATED: 'REVERTIDO',
};

/** As situações que pedem atenção (texto --gold-ui). */
export const ATTENTION_STATUSES: ReadonlySet<AdminAuditStatus> = new Set([
  'PENDING_CONFIRMATION',
  'PENDING_APPROVAL',
  'REJECTED',
  'FAILED',
]);

const TARGET_LABELS: Record<string, string> = {
  PLAYER: 'Jogador',
  POKEMON: 'Pokémon',
  BATTLE: 'Batalha',
  ENCOUNTER: 'Encontro',
  CONTENT_RELEASE: 'Versão de conteúdo',
  CONTENT_RESOURCE: 'Conteúdo',
  ADMIN_PRINCIPAL: 'Administrador',
  BATCH: 'Lote de jogadores',
  PRINCIPAL: 'Administrador',
  RELEASE: 'Versão de conteúdo',
};

export const RISK_LABELS = ['Consulta', 'Leve', 'Moderada', 'Sensível', 'Crítica'] as const;

export function operationLabel(operationType: string): string {
  return OPERATION_LABELS[operationType] ?? 'Outra operação';
}

export function targetLabel(targetType: string): string {
  return TARGET_LABELS[targetType] ?? 'Outro alvo';
}

export function riskLabel(tier: number): string {
  return RISK_LABELS[tier] ?? 'Não informado';
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status as AdminAuditStatus] ?? 'OUTRA SITUAÇÃO';
}

/** O filtro de hoje: a situação exata e o texto em qualquer um dos campos humanos. */
export function filterAudit(
  entries: readonly AdminAuditEntry[],
  query: string,
  status: AdminAuditStatus | 'ALL',
): AdminAuditEntry[] {
  const normalized = query.trim().toLocaleLowerCase('pt-BR');
  return entries.filter((entry) => {
    if (status !== 'ALL' && entry.status !== status) return false;
    if (!normalized) return true;
    return [
      operationLabel(entry.operationType),
      entry.actorDisplayName,
      entry.reason ?? '',
      targetLabel(entry.targetType),
      statusLabel(entry.status),
    ].some((value) => value.toLocaleLowerCase('pt-BR').includes(normalized));
  });
}

export function auditCountText(shown: number, total: number): string {
  return `Exibindo ${shown} de ${total} ${total === 1 ? 'registro' : 'registros'}.`;
}
