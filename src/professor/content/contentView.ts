export type ResourceKind =
  | 'SPECIES'
  | 'MOVE'
  | 'ITEM'
  | 'AREA'
  | 'ENCOUNTER_TABLE'
  | 'REWARD'
  | 'EFFECT';
export type DraftAction = 'CREATE' | 'REPLACE' | 'DEACTIVATE';

/** Os tipos e os modelos são os de hoje (`AdminContentPage`), sem mudança. */
export const RESOURCE_KINDS: Array<{ value: ResourceKind; label: string }> = [
  { value: 'SPECIES', label: 'Espécie' },
  { value: 'MOVE', label: 'Golpe' },
  { value: 'ITEM', label: 'Item' },
  { value: 'AREA', label: 'Área' },
  { value: 'ENCOUNTER_TABLE', label: 'Tabela de encontro' },
  { value: 'REWARD', label: 'Recompensa' },
  { value: 'EFFECT', label: 'Efeito' },
];

export const DRAFT_ACTIONS: Array<{ value: DraftAction; plate: string; word: string }> = [
  { value: 'CREATE', plate: 'CRIAR', word: 'Criar um recurso novo' },
  { value: 'REPLACE', plate: 'SUBSTITUIR', word: 'Substituir um recurso existente' },
  { value: 'DEACTIVATE', plate: 'DESATIVAR', word: 'Desativar um recurso existente' },
];

const CREATE_TEMPLATES: Record<ResourceKind, Record<string, unknown>> = {
  SPECIES: {
    slug: 'nova-especie',
    nationalDex: 1,
    displayName: 'Nova espécie',
    catchRate: null,
    baseExp: null,
    data: {},
  },
  MOVE: {
    slug: 'novo-golpe',
    displayName: 'Novo golpe',
    typeId: '',
    category: 'STATUS',
    power: null,
    accuracy: 100,
    priority: 0,
    maxPp: 10,
    effectKey: null,
    effectConfig: {},
    flags: { makesContact: false },
  },
  ITEM: {
    slug: 'novo-item',
    displayName: 'Novo item',
    itemKind: 'GENERAL',
    effectKey: null,
    effectConfig: {},
  },
  AREA: { regionId: '', slug: 'nova-area', displayName: 'Nova área', data: {} },
  ENCOUNTER_TABLE: { areaId: '', slug: 'nova-tabela', conditions: {}, entries: [] },
  REWARD: {
    slug: 'nova-recompensa',
    displayName: 'Nova recompensa',
    program: { schemaVersion: 1, grants: [] },
  },
  EFFECT: {
    slug: 'novo-efeito',
    scope: 'POKEMON',
    stackingPolicy: 'REPLACE',
    durationModel: 'PERSISTENT',
    rules: { schemaVersion: 1, operations: [] },
  },
};

const REPLACE_TEMPLATES: Record<ResourceKind, Record<string, unknown>> = {
  SPECIES: { displayName: 'Espécie', catchRate: null, baseExp: null, data: {} },
  MOVE: {
    displayName: 'Golpe',
    typeId: '',
    category: 'STATUS',
    power: null,
    accuracy: 100,
    priority: 0,
    maxPp: 10,
    effectKey: null,
    effectConfig: {},
    flags: { makesContact: false },
  },
  ITEM: { displayName: 'Item', itemKind: 'GENERAL', effectKey: null, effectConfig: {} },
  AREA: { displayName: 'Área', data: {} },
  ENCOUNTER_TABLE: { conditions: {}, entries: [] },
  REWARD: { displayName: 'Recompensa', program: { schemaVersion: 1, grants: [] } },
  EFFECT: {
    scope: 'POKEMON',
    stackingPolicy: 'REPLACE',
    durationModel: 'PERSISTENT',
    rules: { schemaVersion: 1, operations: [] },
  },
};

export function prettyTemplate(action: DraftAction, kind: ResourceKind): string {
  const source = action === 'CREATE' ? CREATE_TEMPLATES[kind] : REPLACE_TEMPLATES[kind];
  return JSON.stringify(source, null, 2);
}

export function kindLabel(kind: ResourceKind): string {
  return RESOURCE_KINDS.find((entry) => entry.value === kind)?.label ?? 'Conteúdo';
}

/** "Versão 3" (o número que o servidor manda, sem zero à esquerda; sem número, só "Versão"). */
export function releaseNumber(releaseNo: string): string {
  const clean = releaseNo.trim();
  if (/^\d+$/.test(clean)) return `Versão ${Number(clean)}`;
  return 'Versão';
}
