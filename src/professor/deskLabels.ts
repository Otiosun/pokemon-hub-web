const OTHER_STATE = 'Outro estado';

const PLAYER_STATUS: Record<string, string> = {
  ACTIVE: 'Ativo',
  SUSPENDED: 'Suspenso',
  ARCHIVED: 'Arquivado',
};

export function playerStatusLabel(status: string): string {
  return PLAYER_STATUS[status] ?? OTHER_STATE;
}

export function liveStateLabel(
  battle: { status: string } | null,
  encounter: { status: string } | null,
): string {
  if (battle) return 'Em batalha';
  if (encounter) return encounter.status === 'IN_BATTLE' ? 'Em batalha' : 'Em encontro';
  return 'Livre';
}

export function battleTypeLabel(type: string): string {
  return type === 'PVP' ? 'Contra jogador' : 'Contra o jogo';
}

const MAJOR_STATUS: Record<string, string> = {
  BURN: 'Queimado',
  POISON: 'Envenenado',
  BAD_POISON: 'Muito envenenado',
  PARALYSIS: 'Paralisado',
  SLEEP: 'Dormindo',
  FREEZE: 'Congelado',
};

export function majorStatusLabel(key: string): string {
  return MAJOR_STATUS[key] ?? OTHER_STATE;
}

export function placementLabel(
  placement: { kind: 'TEAM' | 'BOX'; boxNo: number | null; slotNo: number } | null,
): string {
  if (!placement) return 'Fora do Time e da Box';
  if (placement.kind === 'TEAM') return `Time · espaço ${placement.slotNo}`;
  return `Box ${placement.boxNo ?? '—'} · espaço ${placement.slotNo}`;
}

function words(value: string): string {
  const spaced = value
    .split(/[._:\-\s]+/)
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('pt-BR');
  return spaced.charAt(0).toLocaleUpperCase('pt-BR') + spaced.slice(1);
}

export function slugLabel(slug: string): string {
  return words(slug);
}

export function dexNumber(dex: number): string {
  return `Nº ${dex}`;
}

const DATE_PARTS = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function deskDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    DATE_PARTS.formatToParts(date).find((entry) => entry.type === type)?.value ?? '';
  const day = String(Number(part('day')));
  const hour = String(Number(part('hour')));
  return `${day} de ${part('month')} de ${part('year')}, ${hour}:${part('minute')}`;
}

const RELEASE_STATUS: Record<string, string> = {
  DRAFT: 'Rascunho',
  VALIDATED: 'Validado',
  PUBLISHED: 'Publicado',
};

export function releaseStatusLabel(status: string): string {
  return RELEASE_STATUS[status] ?? OTHER_STATE;
}

const CAPABILITY_LABELS: Record<string, string> = {
  'central.view': 'Acessar a Central ADM',
  'player.read': 'Ver jogadores',
  'player.read_sensitive': 'Ver dados sensíveis',
  'player.registration.read': 'Ver fichas em análise',
  'player.registration.approve': 'Aprovar fichas',
  'player.registration.reject': 'Rejeitar fichas',
  'player.registration.request_changes': 'Pedir alterações na ficha',
  'player.registration.reopen': 'Reabrir análise de ficha',
  'player.access.suspend': 'Suspender jogador',
  'player.access.restore': 'Restaurar acesso do jogador',
  'player.location.correct': 'Corrigir localização',
  'progression.adjust': 'Dar/remover progressão',
  'inventory.adjust': 'Dar/remover itens',
  'wallet.adjust': 'Dar/remover dinheiro',
  'pokedex.seen.grant': 'Registrar Pokémon como VISTO',
  'pokedex.correct': 'Corrigir Pokédex',
  'pokemon.create': 'Criar Pokémon',
  'pokemon.roster.manage': 'Mover Pokémon entre Time/Box',
  'pokemon.edit.basic': 'Editar dados básicos de Pokémon',
  'pokemon.edit.mechanics': 'Editar mecânicas de Pokémon',
  'pokemon.moves.edit': 'Editar golpes',
  'pokemon.training.edit': 'Editar treino/valores',
  'pokemon.ability.edit': 'Editar habilidade',
  'pokemon.archive_remove': 'Arquivar/remover Pokémon',
  'encounter.force_close': 'Encerrar encontro à força',
  'battle.force_cancel': 'Cancelar batalha à força',
  'content.publish': 'Publicar conteúdo',
  'content.rollback_release': 'Reverter release de conteúdo',
  'audit.read': 'Ver auditoria',
  // as chaves que as próprias páginas da Central conferem (e as do catálogo de testes), em linguagem de gente
  'progression.trainer.adjust': 'Ajustar progresso do treinador',
  'pokedex.read': 'Ver Pokédex',
  'pokemon.roster.move': 'Mover Pokémon entre Time e Box',
  'pokemon.hp.correct': 'Corrigir HP de Pokémon',
  'pokemon.status.correct': 'Corrigir condição de Pokémon',
  'pokemon.progress.correct': 'Corrigir nível e experiência de Pokémon',
  'pokemon.archive': 'Arquivar Pokémon',
  'pokemon.effect.apply': 'Aplicar efeitos em Pokémon',
  'pokemon.effect.remove': 'Remover efeitos de Pokémon',
  'economy.read': 'Ver moedas e economia',
  'inventory.read': 'Ver catálogo de itens',
  'batch.preview': 'Preparar recompensas em massa',
  'batch.execute.low_risk': 'Enviar recompensas em massa',
  'battle.correct_state': 'Corrigir estado de batalha',
  'encounter.close': 'Encerrar encontro',
  'encounter.support': 'Ajudar em encontro',
  'content.draft.create': 'Criar conteúdo em rascunho',
  'content.draft.edit': 'Editar conteúdo em rascunho',
  'content.draft.replace': 'Substituir conteúdo em rascunho',
  'content.draft.deactivate': 'Desativar conteúdo em rascunho',
  'content.validate': 'Validar conteúdo',
  'content.release.validate': 'Validar release de conteúdo',
  'content.release.publish': 'Publicar release de conteúdo',
  'community.group.manage': 'Gerenciar grupos da comunidade',
  'admin.role.assign': 'Dar papéis administrativos',
};

export function capabilityLabel(key: string): string {
  return CAPABILITY_LABELS[key] ?? `Permissão: ${words(key)}`;
}

const NEUTRAL_REJECTION = 'O servidor recusou a operação. Nada foi alterado.';

const REJECTIONS: Record<string, string> = {
  ADMIN_TEAM_REJECTED: 'A alteração da equipe foi recusada. Nada foi alterado.',
  ADMIN_OPERATION_UNKNOWN_RESULT:
    'Não deu para confirmar o resultado. Confira a Auditoria antes de tentar de novo.',
  ADMIN_OPERATION_STEP_LIMIT: 'A operação passou do limite de etapas. Nada foi alterado.',
  ADMIN_INVALID_OPERATION_STATE:
    'A operação não pode ser feita no estado atual. Atualize a tela e tente de novo.',
  ADMIN_DOMAIN_OPERATION_REJECTED: 'As regras do jogo recusaram esta operação. Nada foi alterado.',
  ADMIN_BATCH_UNEXPECTED_APPROVAL_GATE:
    'O lote pediu uma aprovação que esta tela não faz. Nada foi alterado.',
  ADMIN_BATCH_INVALID_RESULT: 'A resposta do lote veio incompleta. Confira a Auditoria.',
};

export function rejectionText(code: string): string {
  return REJECTIONS[code] ?? NEUTRAL_REJECTION;
}

const ACTIVITY_KIND: Record<string, string> = {
  TRAINER_PROGRESS: 'Progresso do treinador',
  INVENTORY: 'Mudança na mochila',
  WALLET: 'Mudança no dinheiro',
  POKEMON_HISTORY: 'Histórico de Pokémon',
};

export function activityLine(activity: {
  kind: string;
  sourceType: string;
  reason: string | null;
}): { what: string; why: string } {
  return {
    what: ACTIVITY_KIND[activity.kind] ?? 'Atividade registrada',
    why: activity.reason ?? 'Sem motivo registrado',
  };
}

/*
 * Nomes dos efeitos: a ficha e o catálogo só trazem o slug (nenhum nome de exibição). Os conhecidos ganham um nome em
 * português; um desconhecido que se lê como palavras aparece legível pelo `slugLabel` (o admin precisa saber qual
 * efeito é); só o que não tem letra, ou parece UUID, vira um nome neutro.
 */
const EFFECTS: Record<string, string> = {
  'xp-boost-leve': 'Bônus leve de XP',
  'protecao-de-batalha': 'Proteção de batalha',
};

const UUID_LIKE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function effectLabel(slug: string): string {
  const clean = slug.trim();
  const known = EFFECTS[clean];
  if (known) return known;
  if (!/\p{L}/u.test(clean) || UUID_LIKE.test(clean)) return 'Efeito especial';
  return slugLabel(clean);
}
