export type DeskModuleId =
  | 'guide'
  | 'players'
  | 'pokemon'
  | 'economy'
  | 'world'
  | 'content'
  | 'audit'
  | 'security';

export type DeskModule = {
  id: DeskModuleId;
  name: string;
  detail: string;
  prefixes: readonly string[];
  href: string | null;
  cta: string;
  icon: string;
};

const icon = (name: string) => `/assets/console/icons/${name}.png`;

/** Ordem, textos e prefixos de capacidade são os de `MODULES` do AdminPage de hoje. */
export const DESK_MODULES: readonly DeskModule[] = [
  {
    id: 'guide',
    name: 'MANUAL',
    detail: 'Guia interativo do site e de todos os comandos do bot.',
    prefixes: [],
    href: '/admin/guia',
    cta: 'ABRIR MANUAL',
    icon: icon('key-item-rotom-catalog'),
  },
  {
    id: 'players',
    name: 'JOGADORES',
    detail: 'Perfis, acesso, progressão, localização e suporte.',
    prefixes: ['player.', 'progression.', 'pokedex.'],
    href: '/admin/players',
    cta: 'ABRIR JOGADORES',
    icon: icon('evo-item-thunder-stone'),
  },
  {
    id: 'pokemon',
    name: 'POKéMON',
    detail: 'Roster, edição, movimentos, efeitos e ciclo de vida.',
    prefixes: ['pokemon.', 'effect.', 'effects.'],
    href: '/admin/players',
    cta: 'ABRIR POKéMON',
    icon: icon('ball-poke'),
  },
  {
    id: 'economy',
    name: 'ECONOMIA',
    detail: 'Ajustes individuais e recompensas em massa com preview.',
    prefixes: ['inventory.', 'wallet.', 'economy.', 'reward.', 'batch.', 'progression.'],
    href: '/admin/rewards',
    cta: 'ABRIR ECONOMIA',
    icon: icon('hold-item-lucky-egg'),
  },
  {
    id: 'world',
    name: 'MUNDO E BATALHA',
    detail: 'Encontros, batalhas, regiões e correções operacionais.',
    prefixes: ['world.', 'encounter.', 'battle.'],
    href: '/admin/players',
    cta: 'ABRIR BATALHAS',
    icon: icon('medicine-potion'),
  },
  {
    id: 'content',
    name: 'CONTEÚDO',
    detail: 'Drafts, validação e publicação dos releases do RPG.',
    prefixes: ['content.'],
    href: '/admin/content',
    cta: 'ABRIR CONTEÚDO',
    icon: icon('key-item-town-map'),
  },
  {
    id: 'audit',
    name: 'AUDITORIA',
    detail: 'Histórico recente das ações administrativas, responsáveis e justificativas.',
    prefixes: ['audit.', 'admin_operation.'],
    href: '/admin/audit',
    cta: 'ABRIR AUDITORIA',
    icon: icon('key-item-devon-scope'),
  },
  {
    id: 'security',
    name: 'EQUIPE',
    detail: 'Equipe, capacidades e operações sensíveis.',
    prefixes: ['admin_', 'admin.', 'community.', 'batch.', 'UAT_'],
    href: '/admin/team',
    cta: 'ABRIR EQUIPE',
    icon: icon('ball-master'),
  },
];

export type DeskAccess = { owner: boolean; capabilities: readonly string[] };

export function deskModuleState(
  module: DeskModule,
  access: DeskAccess,
): { available: boolean; href: string | null; grants: number } {
  const matching = access.capabilities.filter((capability) =>
    module.prefixes.some((prefix) => capability.startsWith(prefix)),
  ).length;
  const available =
    module.id === 'guide' ? true : module.id === 'security' ? access.owner : matching > 0;
  // um módulo fechado não conta nada (a EQUIPE de quem não é dono não soma os prefixos que dividiria com a Economia)
  return { available, href: available ? module.href : null, grants: available ? matching : 0 };
}

const ROUTE_MODULES: readonly (readonly [string, DeskModuleId | 'premium'])[] = [
  ['/admin/guia', 'guide'],
  ['/admin/players', 'players'],
  ['/admin/rewards', 'economy'],
  ['/admin/content', 'content'],
  ['/admin/audit', 'audit'],
  ['/admin/team', 'security'],
  ['/admin/premium', 'premium'],
];

export function activeDeskModule(path: string): DeskModuleId | 'home' | 'premium' | null {
  const clean = path.split(/[?#]/)[0]?.replace(/\/+$/, '') ?? '';
  if (clean === '/admin') return 'home';
  for (const [prefix, id] of ROUTE_MODULES) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) return id;
  }
  return null;
}

export function premiumEntry(
  access: DeskAccess,
  mode: 'preview' | 'local' | null,
): { href: '/admin/premium'; badge: 'TESTES' | 'AO VIVO' } | null {
  if (!access.owner || mode === null) return null;
  return { href: '/admin/premium', badge: mode === 'local' ? 'AO VIVO' : 'TESTES' };
}
