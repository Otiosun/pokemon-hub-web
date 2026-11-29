import type { PlayerPortalInventoryItem } from '../../../player-api/playerPortalClient';

/** O ícone local de um item: o caminho e o lado do PNG em pixels (a tela escala por inteiro). */
export type BagIcon = { src: string; px: number };

/**
 * Uma linha da BOLSA: o item como a tela mostra (quantidade já formatada, a categoria legível de um item conhecido
 * ou null, o ícone local ou null). O código do item (slug) nunca vai à tela (G8).
 */
export type BagRow = {
  id: string;
  name: string;
  category: string | null;
  quantity: string;
  icon: BagIcon | null;
  aria: string;
};

/** A quantidade em pt-BR (inteiro de qualquer tamanho); o que não é inteiro sai cru, como sempre saiu. */
export function bagQuantityLabel(quantity: string): string {
  try {
    return BigInt(quantity).toLocaleString('pt-BR');
  } catch {
    return quantity;
  }
}

/** TOTAL da faixa: soma só as quantidades que são inteiros (o cru fica de fora), em pt-BR. */
export function bagTotal(items: readonly PlayerPortalInventoryItem[]): string {
  let total = 0n;
  for (const item of items) {
    try {
      total += BigInt(item.quantity);
    } catch {
      // quantidade que não é inteiro: aparece crua na linha, fora do TOTAL
    }
  }
  return total.toLocaleString('pt-BR');
}

const ICONS = '/assets/console/icons/';

/** Só os ícones que moram no próprio site (Decisão 2): o resto mostra o saquinho de pixel. */
const ITEM_ICONS: Readonly<Record<string, string>> = {
  'poke-ball': 'ball-poke.png',
  'great-ball': 'ball-great.png',
  'master-ball': 'ball-master.png',
  potion: 'medicine-potion.png',
  'lucky-egg': 'hold-item-lucky-egg.png',
  'thunder-stone': 'evo-item-thunder-stone.png',
  'escape-rope': 'other-item-escape-rope.png',
  bicycle: 'key-item-bicycle.png',
  'town-map': 'key-item-town-map.png',
  'poke-flute': 'key-item-poke-flute.png',
  'devon-scope': 'key-item-devon-scope.png',
  'rotom-catalog': 'key-item-rotom-catalog.png',
};

/** As bolas de pixel da Champion Store (30 × 30, também do próprio site). */
const STORE_BALLS = '/champion-store/sprites/';
const STORE_BALL_SLUGS: ReadonlySet<string> = new Set([
  'ultra-ball',
  'dive-ball',
  'dusk-ball',
  'luxury-ball',
  'premier-ball',
]);

export function bagItemIcon(slug: string): BagIcon | null {
  const file = Object.hasOwn(ITEM_ICONS, slug) ? ITEM_ICONS[slug] : undefined;
  if (file) return { src: `${ICONS}${file}`, px: 32 };
  if (STORE_BALL_SLUGS.has(slug)) return { src: `${STORE_BALLS}${slug}.png`, px: 30 };
  return null;
}

/** A categoria de cada item conhecido (tabela local): o desconhecido não ganha categoria nenhuma (nunca inventada). */
const CATEGORY_SLUGS: ReadonlyArray<readonly [string, readonly string[]]> = [
  [
    'Bola de captura',
    [
      'poke-ball',
      'great-ball',
      'ultra-ball',
      'master-ball',
      'safari-ball',
      'premier-ball',
      'dive-ball',
      'dusk-ball',
      'luxury-ball',
      'net-ball',
      'nest-ball',
      'repeat-ball',
      'timer-ball',
      'quick-ball',
      'heal-ball',
    ],
  ],
  [
    'Remédio',
    [
      'potion',
      'super-potion',
      'hyper-potion',
      'max-potion',
      'full-restore',
      'full-heal',
      'revive',
      'max-revive',
      'antidote',
      'paralyze-heal',
      'awakening',
      'burn-heal',
      'ice-heal',
      'ether',
      'max-ether',
      'elixir',
      'max-elixir',
    ],
  ],
  [
    'Item de evolução',
    ['thunder-stone', 'fire-stone', 'water-stone', 'leaf-stone', 'moon-stone', 'sun-stone'],
  ],
  ['Item para segurar', ['lucky-egg', 'leftovers', 'exp-share', 'amulet-coin']],
  ['Item-chave', ['bicycle', 'town-map', 'poke-flute', 'devon-scope', 'rotom-catalog']],
  ['Utilidade', ['escape-rope', 'repel', 'super-repel', 'max-repel']],
];
const CATEGORY_BY_SLUG: ReadonlyMap<string, string> = new Map(
  CATEGORY_SLUGS.flatMap(([category, slugs]) => slugs.map((slug) => [slug, category] as const)),
);

export function bagCategory(slug: string): string | null {
  return CATEGORY_BY_SLUG.get(slug) ?? null;
}

/** As linhas da BOLSA em ordem alfabética pt-BR (como hoje), sem mexer na lista recebida. */
export function bagRows(items: readonly PlayerPortalInventoryItem[]): BagRow[] {
  return [...items]
    .sort((left, right) => left.displayName.localeCompare(right.displayName, 'pt-BR'))
    .map((item) => {
      const quantity = bagQuantityLabel(item.quantity);
      const category = bagCategory(item.itemSlug);
      return {
        id: item.itemId,
        name: item.displayName,
        category,
        quantity,
        icon: bagItemIcon(item.itemSlug),
        aria: `${item.displayName}, ${category ? `${category}, ` : ''}${quantity} unidades`,
      };
    });
}

/** A fala do Rotom no detalhe do item. */
export function bagItemLines(row: BagRow): string[] {
  return [`Você tem ${row.quantity} × ${row.name} na Bolsa.`];
}

/** Tela de estado da BOLSA: placa, marca e as frases de hoje. */
export function bagStatePlate(status: 'loading' | 'unauthenticated' | 'unavailable' | 'empty'): {
  plate: string;
  mark: 'ball' | 'question';
  lines: string[];
} {
  switch (status) {
    case 'loading':
      return { plate: 'SINCRONIZANDO', mark: 'ball', lines: ['Sincronizando inventário oficial…'] };
    case 'unauthenticated':
      return {
        plate: 'SEM SESSÃO',
        mark: 'question',
        lines: ['Sua sessão não está ativa. Abra o Hub novamente pelo acesso do bot.'],
      };
    case 'unavailable':
      return {
        plate: 'INDISPONÍVEL',
        mark: 'question',
        lines: ['Não foi possível consultar o inventário agora.'],
      };
    default:
      return {
        plate: 'BOLSA VAZIA',
        mark: 'ball',
        lines: ['Nenhum item registrado no inventário.'],
      };
  }
}
