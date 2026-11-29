import type { AdminTeamCapability } from '../../player-api/playerPortalAdminTeamClient';
import { capabilityLabel, rejectionText } from '../deskLabels';

/*
 * Equipe (/admin/team, só donos): as categorias e o filtro de hoje (saíram do `.tsx` sem mudar), os rótulos em
 * linguagem de gente (`capabilityLabel`, nunca a chave) e as frases da página.
 */

export const CATEGORY_ORDER = [
  'ACESSO',
  'JOGADORES',
  'POKÉMON',
  'ECONOMIA',
  'MUNDO E BATALHA',
  'CONTEÚDO',
  'ADMINISTRAÇÃO',
  'OUTROS',
] as const;

export type TeamCategory = (typeof CATEGORY_ORDER)[number];

export function categoryFor(key: string): TeamCategory {
  if (key === 'central.view') return 'ACESSO';
  if (key.startsWith('player.') || key.startsWith('progression.') || key.startsWith('pokedex.'))
    return 'JOGADORES';
  if (key.startsWith('pokemon.') || key.startsWith('effect.') || key.startsWith('effects.')) {
    return 'POKÉMON';
  }
  if (
    key.startsWith('wallet.') ||
    key.startsWith('inventory.') ||
    key.startsWith('economy.') ||
    key.startsWith('reward.') ||
    key.startsWith('batch.')
  )
    return 'ECONOMIA';
  if (key.startsWith('world.') || key.startsWith('encounter.') || key.startsWith('battle.')) {
    return 'MUNDO E BATALHA';
  }
  if (key.startsWith('content.')) return 'CONTEÚDO';
  if (
    key.startsWith('admin.') ||
    key.startsWith('admin_') ||
    key.startsWith('audit.') ||
    key.startsWith('community.')
  )
    return 'ADMINISTRAÇÃO';
  return 'OUTROS';
}

export type CapabilityGroup = { category: TeamCategory; capabilities: AdminTeamCapability[] };

/** O filtro de hoje: a busca casa com a chave ou com o rótulo (a chave só é usada aqui, nunca aparece). */
export function groupCapabilities(
  catalog: readonly AdminTeamCapability[],
  query: string,
): CapabilityGroup[] {
  const normalized = query.trim().toLocaleLowerCase('pt-BR');
  const map = new Map<TeamCategory, AdminTeamCapability[]>();
  for (const capability of catalog) {
    const label = capabilityLabel(capability.key);
    if (
      normalized &&
      !capability.key.toLocaleLowerCase('pt-BR').includes(normalized) &&
      !label.toLocaleLowerCase('pt-BR').includes(normalized)
    )
      continue;
    const category = categoryFor(capability.key);
    const current = map.get(category) ?? [];
    current.push(capability);
    map.set(category, current);
  }
  return CATEGORY_ORDER.map((category) => ({
    category,
    capabilities: map.get(category) ?? [],
  })).filter((group) => group.capabilities.length > 0);
}

/*
 * Tipos de operação do catálogo (o que a auditoria registra, rótulo "Executar …"): na Equipe ficam num subgrupo
 * "Operações registradas" dentro da categoria, abaixo dos poderes que as telas conferem (portão r2, D6).
 */
const REGISTERED_OPERATIONS: ReadonlySet<string> = new Set([
  'pokemon.roster.move',
  'pokemon.progress.correct',
  'pokemon.hp.correct',
  'pokemon.status.correct',
  'pokemon.archive',
  'pokemon.effect.apply',
  'pokemon.effect.remove',
  'encounter.close',
  'content.draft.create',
  'content.draft.replace',
  'content.draft.deactivate',
  'content.release.validate',
  'content.release.publish',
]);

export function isRegisteredOperation(key: string): boolean {
  return REGISTERED_OPERATIONS.has(key);
}

/** O anúncio do marcar/limpar em massa: quantos ficaram marcados no total. */
export function markedNowText(n: number): string {
  return n === 1 ? '1 poder marcado agora.' : `${n} poderes marcados agora.`;
}

/** O anúncio do LIMPAR ENCONTRADOS: confirma a limpeza e diz quantos ficaram marcados no total. */
export function clearedNowText(n: number): string {
  return n === 1 ? 'Limpos. 1 poder marcado no total.' : `Limpos. ${n} poderes marcados no total.`;
}

export function powersText(n: number): string {
  return n === 1 ? '1 poder' : `${n} poderes`;
}

/** Quantos entram e quantos saem, comparando o que está salvo com o rascunho. */
export function powersDiff(
  saved: readonly string[],
  draft: ReadonlySet<string>,
): { added: string[]; removed: string[] } {
  const before = new Set(saved);
  return {
    added: [...draft].filter((key) => !before.has(key)).sort(),
    removed: saved.filter((key) => !draft.has(key)).sort(),
  };
}

const SHOWN = 5;

/** Uma linha do resumo: "2 poderes: Ver auditoria, Ver jogadores" (em ordem de nome, até 5, depois "e mais N"). */
export function diffLine(keys: readonly string[]): string {
  if (keys.length === 0) return 'Nenhum';
  const names = keys
    .map(capabilityLabel)
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    .slice(0, SHOWN);
  const rest = keys.length - names.length;
  return `${powersText(keys.length)}: ${names.join(', ')}${rest > 0 ? ` e mais ${rest}` : ''}`;
}

export function principalStatusLabel(status: string): string | null {
  if (status === 'ACTIVE') return null;
  if (status === 'DISABLED') return 'Desativado';
  return 'Outra situação';
}

export const TEAM_CONFLICT =
  'As permissões mudaram em outra sessão. Reabra a tela antes de salvar novamente.';

type Failure =
  | { status: 'unauthenticated' | 'forbidden' | 'conflict' }
  | { status: 'rejected'; code: string };

/** As frases de hoje; o código de recusa vira texto humano (`rejectionText`), nunca aparece cru. */
export function teamFailureText(action: 'save' | 'add' | 'reception', result: Failure): string {
  if (result.status === 'rejected') return rejectionText(result.code);
  if (action === 'save') {
    return result.status === 'conflict'
      ? TEAM_CONFLICT
      : 'Você não possui autorização para essa alteração.';
  }
  if (action === 'add') return 'Você não possui autorização para adicionar administradores.';
  return 'Você não possui autorização para alterar a Recepção.';
}
