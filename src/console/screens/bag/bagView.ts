import type { PlayerPortalInventoryItem } from '../../../player-api/playerPortalClient';

/** Uma linha da BOLSA: o item como a tela mostra (quantidade já formatada, ícone local ou null). */
export type BagRow = {
  id: string;
  name: string;
  slug: string;
  quantity: string;
  icon: string | null;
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

export function bagItemIcon(slug: string): string | null {
  const file = Object.hasOwn(ITEM_ICONS, slug) ? ITEM_ICONS[slug] : undefined;
  return file ? `${ICONS}${file}` : null;
}

/** As linhas da BOLSA em ordem alfabética pt-BR (como hoje), sem mexer na lista recebida. */
export function bagRows(items: readonly PlayerPortalInventoryItem[]): BagRow[] {
  return [...items]
    .sort((left, right) => left.displayName.localeCompare(right.displayName, 'pt-BR'))
    .map((item) => {
      const quantity = bagQuantityLabel(item.quantity);
      return {
        id: item.itemId,
        name: item.displayName,
        slug: item.itemSlug,
        quantity,
        icon: bagItemIcon(item.itemSlug),
        aria: `${item.displayName}, ${quantity} unidades`,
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
