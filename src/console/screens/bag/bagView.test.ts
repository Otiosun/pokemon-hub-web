import { describe, expect, it } from 'vitest';
import type { PlayerPortalInventoryItem } from '../../../player-api/playerPortalClient';
import {
  bagCategory,
  bagItemIcon,
  bagItemLines,
  bagQuantityLabel,
  bagRows,
  bagStatePlate,
  bagTotal,
} from './bagView';

const files = import.meta.glob('/public/assets/console/icons/*.png', {
  query: '?url',
  import: 'default',
  eager: true,
});
const storeFiles = import.meta.glob('/public/champion-store/sprites/*.png', {
  query: '?url',
  import: 'default',
  eager: true,
});
const available = new Set<string>(
  [...Object.keys(files), ...Object.keys(storeFiles)].map((key) => key.replace(/^\/public/, '')),
);

const item = (
  id: string,
  displayName: string,
  quantity: string,
  itemSlug = 'full-heal',
): PlayerPortalInventoryItem => ({ itemId: id, itemSlug, displayName, quantity });

describe('bagQuantityLabel', () => {
  it('formata BigInt em pt-BR e devolve cru o inválido', () => {
    expect(bagQuantityLabel('18446744073709551615')).toBe('18.446.744.073.709.551.615');
    expect(bagQuantityLabel('abc')).toBe('abc');
    expect(bagQuantityLabel('0')).toBe('0');
    expect(bagQuantityLabel('1200')).toBe('1.200');
  });
});

describe('bagTotal', () => {
  it('soma só as quantidades válidas', () => {
    expect(bagTotal([item('1', 'A', '42'), item('2', 'B', '18'), item('3', 'C', 'abc')])).toBe(
      '60',
    );
    expect(bagTotal([])).toBe('0');
    expect(bagTotal([item('1', 'A', '18446744073709551615'), item('2', 'B', '1')])).toBe(
      '18.446.744.073.709.551.616',
    );
  });
});

describe('bagItemIcon', () => {
  it('só os ícones locais', () => {
    expect(bagItemIcon('poke-ball')).toEqual({
      src: '/assets/console/icons/ball-poke.png',
      px: 32,
    });
    expect(bagItemIcon('potion')?.src).toMatch(/medicine-potion\.png$/);
    expect(bagItemIcon('full-heal')).toBeNull();
    // a Ultra Ball de pixel da Champion Store (30 × 30, do próprio site): o tamanho vai junto para a escala inteira
    expect(bagItemIcon('ultra-ball')).toEqual({
      src: '/champion-store/sprites/ultra-ball.png',
      px: 30,
    });
  });

  it('todo ícone devolvido existe em public/assets/console/icons', () => {
    const slugs = [
      'poke-ball',
      'great-ball',
      'master-ball',
      'potion',
      'lucky-egg',
      'thunder-stone',
      'escape-rope',
      'bicycle',
      'town-map',
      'poke-flute',
      'devon-scope',
      'rotom-catalog',
      'ultra-ball',
      'dive-ball',
      'dusk-ball',
      'luxury-ball',
      'premier-ball',
    ];
    for (const slug of slugs) {
      const icon = bagItemIcon(slug);
      expect(icon, slug).not.toBeNull();
      expect(available, slug).toContain(icon?.src);
    }
  });
});

describe('bagRows', () => {
  it('ordena em pt-BR, mantém o id e monta o rótulo do leitor de tela', () => {
    const rows = bagRows([
      item('u', 'Ultra Ball', '7', 'ultra-ball'),
      item('a', 'Água Fresca', '1200', 'fresh-water'),
    ]);
    expect(rows.map((row) => row.name)).toEqual(['Água Fresca', 'Ultra Ball']);
    expect(rows.map((row) => row.id)).toEqual(['a', 'u']);
    expect(rows[0]).toEqual({
      id: 'a',
      name: 'Água Fresca',
      category: null,
      quantity: '1.200',
      icon: null,
      aria: 'Água Fresca, 1.200 unidades',
    });
    expect(rows[1]).toMatchObject({
      category: 'Bola de captura',
      aria: 'Ultra Ball, Bola de captura, 7 unidades',
    });
  });

  it('nunca mostra o código do item (G8)', () => {
    const rows = bagRows([item('h', 'Full Heal', '3', 'full-heal')]);
    expect(JSON.stringify(rows)).not.toContain('full-heal');
  });

  it('não muda a lista recebida', () => {
    const items = [item('b', 'B', '1'), item('a', 'A', '1')];
    bagRows(items);
    expect(items.map((entry) => entry.itemId)).toEqual(['b', 'a']);
  });
});

describe('bagCategory (G8: categoria legível só de slug conhecido, nunca inventada)', () => {
  it('slugs conhecidos', () => {
    expect(bagCategory('poke-ball')).toBe('Bola de captura');
    expect(bagCategory('ultra-ball')).toBe('Bola de captura');
    expect(bagCategory('super-potion')).toBe('Remédio');
    expect(bagCategory('full-heal')).toBe('Remédio');
    expect(bagCategory('thunder-stone')).toBe('Item de evolução');
    expect(bagCategory('lucky-egg')).toBe('Item para segurar');
    expect(bagCategory('town-map')).toBe('Item-chave');
    expect(bagCategory('escape-rope')).toBe('Utilidade');
  });

  it('desconhecido: nada', () => {
    expect(bagCategory('fresh-water')).toBeNull();
    expect(bagCategory('')).toBeNull();
    expect(bagCategory('constructor')).toBeNull();
  });
});

describe('bagItemLines', () => {
  it('a fala do Rotom no detalhe', () => {
    const [row] = bagRows([item('p', 'Poké Ball', '42', 'poke-ball')]);
    expect(row && bagItemLines(row)).toEqual(['Você tem 42 × Poké Ball na Bolsa.']);
  });
});

describe('bagStatePlate', () => {
  it('as placas e as frases de hoje', () => {
    expect(bagStatePlate('loading')).toEqual({
      plate: 'SINCRONIZANDO',
      mark: 'ball',
      lines: ['Sincronizando inventário oficial…'],
    });
    expect(bagStatePlate('unauthenticated')).toEqual({
      plate: 'SEM SESSÃO',
      mark: 'question',
      lines: ['Sua sessão não está ativa. Abra o Hub novamente pelo acesso do bot.'],
    });
    expect(bagStatePlate('unavailable')).toEqual({
      plate: 'INDISPONÍVEL',
      mark: 'question',
      lines: ['Não foi possível consultar o inventário agora.'],
    });
    expect(bagStatePlate('empty')).toEqual({
      plate: 'BOLSA VAZIA',
      mark: 'ball',
      lines: ['Nenhum item registrado no inventário.'],
    });
  });
});
