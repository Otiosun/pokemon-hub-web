import { formatNationalDexName } from '../features/pokedex/nationalDexRuntime';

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

/** Espécie pelo nome da Pokédex ('mr-mime' → 'Mr Mime'), como os cartões da aba Pokémon (etapa 8, D9). */
export function speciesLabel(slug: string): string {
  return formatNationalDexName(slug);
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
  ARCHIVED: 'Arquivado',
};

export function releaseStatusLabel(status: string): string {
  return RELEASE_STATUS[status] ?? OTHER_STATE;
}

/*
 * Os poderes (a chave nunca aparece). O nome é a única coisa que o dono vê ao dar um poder, então diz o que ele libera
 * de verdade, conferido no Manual (`AdminGuidePage`), nos workflows e nas checagens das páginas. Algumas chaves do
 * catálogo são tipos de operação (o que a auditoria registra), não poderes que as páginas conferem: elas são frases
 * naturais que começam por "Executar" (a etapa que roda e fica registrada), sem prefixo. Dois nomes nunca se repetem
 * (teste).
 */
const UNKNOWN_CAPABILITY = 'Permissão nova (sem nome ainda)';

const CAPABILITY_LABELS: Record<string, string> = {
  'central.view': 'Acessar a Central do Professor',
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
  'progression.adjust': 'Dar ou tirar pontos de progressão',
  'progression.trainer.adjust': 'Corrigir o nível do treinador',
  'inventory.adjust': 'Dar ou tirar itens da mochila',
  'inventory.read': 'Consultar o catálogo de itens',
  'wallet.adjust': 'Dar ou tirar dinheiro',
  'economy.read': 'Consultar as moedas do jogo',
  'pokedex.seen.grant': 'Registrar Pokémon como visto na Pokédex',
  'pokedex.correct': 'Corrigir registros da Pokédex',
  'pokedex.read': 'Consultar as espécies da Pokédex',
  'pokemon.create': 'Entregar Pokémon novo a um jogador',
  'pokemon.roster.manage': 'Mover Pokémon entre Time e Box',
  'pokemon.edit.basic': 'Editar dados básicos de Pokémon',
  'pokemon.edit.mechanics': 'Corrigir nível, HP, condição e efeitos de Pokémon',
  'pokemon.moves.edit': 'Editar golpes de Pokémon',
  'pokemon.training.edit': 'Editar treino e valores de Pokémon',
  'pokemon.ability.edit': 'Editar habilidade de Pokémon',
  'pokemon.archive_remove': 'Arquivar Pokémon de um jogador',
  'pokemon.roster.move': 'Executar a troca de lugar de um Pokémon',
  'pokemon.progress.correct': 'Executar a correção de nível de um Pokémon',
  'pokemon.hp.correct': 'Executar a correção de HP de um Pokémon',
  'pokemon.status.correct': 'Executar a correção de condição de um Pokémon',
  'pokemon.archive': 'Executar o arquivamento de um Pokémon',
  'pokemon.effect.apply': 'Executar a aplicação de efeito em um Pokémon',
  'pokemon.effect.remove': 'Executar a remoção de efeito de um Pokémon',
  'batch.preview': 'Preparar a revisão de recompensas em massa',
  'batch.execute.low_risk': 'Enviar recompensas em massa já revisadas',
  'encounter.support': 'Narrar encontros (criar, iniciar batalha, controlar o selvagem)',
  'encounter.force_close': 'Encerrar à força um encontro travado',
  'encounter.close': 'Executar o encerramento de um encontro',
  'battle.force_cancel': 'Cancelar à força uma batalha travada',
  'battle.correct_state': 'Corrigir HP, contadores e PP dentro de uma batalha',
  'content.draft.edit': 'Criar, trocar e desativar conteúdo em rascunho',
  'content.draft.create': 'Executar a criação de conteúdo no rascunho',
  'content.draft.replace': 'Executar a troca de conteúdo no rascunho',
  'content.draft.deactivate': 'Executar a desativação de conteúdo no rascunho',
  'content.validate': 'Validar versões de conteúdo',
  'content.publish': 'Publicar versões de conteúdo validadas',
  'content.rollback_release': 'Voltar a uma versão anterior de conteúdo',
  'content.release.validate': 'Executar a validação de uma versão de conteúdo',
  'content.release.publish': 'Executar a publicação de uma versão de conteúdo',
  'community.group.manage': 'Habilitar grupos de jogo e da Recepção',
  'admin.role.assign': 'Mudar funções administrativas',
  'audit.read': 'Ver auditoria',
};

/** As chaves com nome próprio (para o teste de nomes únicos). */
export const CAPABILITY_KEYS: readonly string[] = Object.keys(CAPABILITY_LABELS);

export function capabilityLabel(key: string): string {
  // sem nome conhecido: um texto neutro em português (a chave costuma vir em inglês)
  return CAPABILITY_LABELS[key] ?? UNKNOWN_CAPABILITY;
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

/**
 * A mensagem do motor (`adminPokemonOperationWorkflow`, que não muda) sem a palavra "slot": a mesa diz "espaço".
 * Mensagem que não está na lista volta como veio.
 */
const WORKFLOW_TEXTS: Readonly<Record<string, string>> = {
  'O slot do time deve estar entre 1 e 6.': 'O espaço do Time deve estar entre 1 e 6.',
  'Informe um slot válido da Box.': 'Informe um espaço válido da Box.',
};

export function workflowText(message: string): string {
  return WORKFLOW_TEXTS[message] ?? message;
}
