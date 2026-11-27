/**
 * Textos e regras de view do Time como tela do console (sem React, testáveis em node).
 * As regras do motor (mover, último membro) ficam em src/features/collection e no cliente do portal; aqui só o
 * que a tela diz e o destino de ENVIAR À BOX (a mesma regra da TeamPage de antes).
 */
import type { OwnedPokemonView } from '../../../features/collection/ownedPokemonView';
import { type BoxSex, sexLabel } from '../collection/boxView';

export type TeamBoxTarget = { placementKind: 'BOX'; boxNo: number; slotNo: number };

const BOX_SLOTS = 30;
const LAST_MEMBER = 'O Time precisa manter pelo menos um Pokémon ativo.';
const SAVING = 'Salvando a última mudança.';

/**
 * Primeiro slot livre da Box para ENVIAR À BOX (a mesma regra da TeamPage de antes): Box 1 até a última ocupada
 * mais uma, slots 1–30, o primeiro par livre; sem nenhum, a Box seguinte à última, slot 1.
 */
export function firstFreeBoxTarget(
  pokemon: readonly Pick<OwnedPokemonView, 'boxNo' | 'storageSlot'>[],
): TeamBoxTarget {
  const occupied = new Set(
    pokemon
      .filter((item) => item.boxNo !== null && item.storageSlot !== null)
      .map((item) => `${item.boxNo}:${item.storageSlot}`),
  );
  const maxBox = Math.max(1, ...pokemon.map((item) => item.boxNo ?? 0));

  for (let boxNo = 1; boxNo <= maxBox + 1; boxNo += 1) {
    for (let slotNo = 1; slotNo <= BOX_SLOTS; slotNo += 1) {
      if (!occupied.has(`${boxNo}:${slotNo}`)) {
        return { placementKind: 'BOX', boxNo, slotNo };
      }
    }
  }

  return { placementKind: 'BOX', boxNo: maxBox + 1, slotNo: 1 };
}

/** Cor da barra de HP do protótipo: verde > 1/2, amarelo > 1/5, vermelho; sem HP ou sem máximo, nenhuma. */
export function hpTone(current: number | null, max: number | null): 'ok' | 'warn' | 'low' | 'none' {
  if (current === null || max === null || max <= 0) return 'none';
  const ratio = current / max;
  return ratio > 0.5 ? 'ok' : ratio > 0.2 ? 'warn' : 'low';
}

/** Fração da barra de HP (0–1); sem máximo, vazia. */
export function hpRatio(current: number | null, max: number | null): number {
  if (current === null || max === null || max <= 0) return 0;
  return Math.min(1, Math.max(0, current / max));
}

export type TeamChooseOption = { id: string; label: string; disabled?: boolean; hint: string };

/**
 * Menu de um membro (protótipo party + a troca com a Box e o ENVIAR À BOX de antes): o destino da Box e o motivo do
 * bloqueio vão para o LCD (e, no celular, para a própria opção).
 */
export function teamMemberOptions(input: {
  saving: boolean;
  lastMember: boolean;
  storageCount: number;
  target: TeamBoxTarget;
}): TeamChooseOption[] {
  const emptyBox = input.storageCount === 0;
  return [
    { id: 'RESUMO', label: 'RESUMO', hint: 'Abre a ficha deste Pokémon.' },
    {
      id: 'MOVER',
      label: 'MOVER',
      disabled: input.saving,
      hint: input.saving ? SAVING : 'Escolha outro espaço do Time para trocar.',
    },
    {
      id: 'TROCAR',
      label: 'TROCAR COM A BOX',
      disabled: input.saving || emptyBox,
      hint: emptyBox ? 'A Box está vazia.' : input.saving ? SAVING : 'Escolha da Box quem entra no lugar dele.',
    },
    {
      id: 'ENVIAR',
      label: 'ENVIAR À BOX',
      disabled: input.saving || input.lastMember,
      hint: input.lastMember
        ? LAST_MEMBER
        : input.saving
          ? SAVING
          : `Vai para Box ${input.target.boxNo} · espaço ${input.target.slotNo}.`,
    },
    { id: 'CANCELAR', label: 'CANCELAR', hint: 'Fecha este menu.' },
  ];
}

/** Menu de um slot vazio: TRAZER DA BOX abre a lista do armazenamento. */
export function teamEmptyOptions(input: { saving: boolean; storageCount: number }): TeamChooseOption[] {
  const empty = input.storageCount === 0;
  return [
    {
      id: 'TRAZER',
      label: 'TRAZER DA BOX',
      disabled: input.saving || empty,
      hint: empty ? 'A Box está vazia.' : input.saving ? SAVING : 'Escolha quem entra neste espaço.',
    },
    { id: 'CANCELAR', label: 'CANCELAR', hint: 'Fecha este menu.' },
  ];
}

/** Sucesso de mover para um slot do Time (os textos de antes): troca, ou entrada num slot vazio. */
export function teamMoveMessage(input: { nick: string; occupant: string | null; slotNo: number }): string {
  return input.occupant
    ? `${input.nick} e ${input.occupant} trocaram de posição.`
    : `${input.nick} entrou no espaço ${input.slotNo}.`;
}

/** Sucesso de TROCAR COM DA BOX (o texto de antes): quem veio da Box entra no lugar do membro. */
export function teamSwapMessage(incoming: string, outgoing: string): string {
  return `${incoming} entrou no Time no lugar de ${outgoing}.`;
}

/** Sucesso de ENVIAR À BOX (o texto de antes). */
export function teamSendMessage(nick: string, target: TeamBoxTarget): string {
  return `${nick} foi enviado para Box ${target.boxNo} · espaço ${target.slotNo}.`;
}

/** LCD com o cursor num membro: apelido e nível no título; espécie (se diferente), HP e slot no texto. */
export function teamSlotLcd(input: {
  nickname: string;
  species: string;
  level: number;
  currentHp: number;
  maxHp: number | null;
  slotNo: number;
}): { title: string; text: string } {
  const parts = [
    ...(input.species !== input.nickname ? [input.species] : []),
    `PS ${input.currentHp}/${input.maxHp ?? '—'}`,
    `espaço ${input.slotNo}`,
  ];
  return { title: `${input.nickname.toUpperCase()} Nv${input.level}`, text: parts.join(' · ') };
}

export type TeamHint = readonly [key: string, action: string];

/** Com um menu de escolha aberto (Box e Time, M5): ▲▼ escolhem, A confirma, B volta. */
export const CHOOSE_HINTS: readonly TeamHint[] = [
  ['▲▼', 'escolher'],
  ['A', 'confirmar'],
  ['B', 'voltar'],
];

/**
 * O que o leitor de tela ouve de um membro do Time (X2, R5): apelido, espécie, nível, sexo, posição no Time, PS atual/máximo,
 * brilhante e caído.
 */
export function teamMemberLabel(
  pokemon: Pick<OwnedPokemonView, 'nickname' | 'species' | 'level' | 'currentHp' | 'maxHp' | 'shiny' | 'fainted'> & {
    sex: BoxSex;
  },
  slot: number,
): string {
  return [
    pokemon.nickname === pokemon.species ? pokemon.nickname : `${pokemon.nickname}, ${pokemon.species}`,
    `nível ${pokemon.level}`,
    sexLabel(pokemon.sex),
    `no Time, posição ${slot}`,
    pokemon.maxHp === null ? `PS ${pokemon.currentHp}` : `PS ${pokemon.currentHp} de ${pokemon.maxHp}`,
    ...(pokemon.shiny ? ['brilhante'] : []),
    ...(pokemon.fainted ? ['caído'] : []),
  ].join(', ');
}

/** Dicas por estado (protótipo party: "A opções B voltar"; mover: "A trocar aqui B cancelar"). */
export function teamHints(input: { view: 'list' | 'move' | 'bring' | 'state' | 'choose'; depth: number }): TeamHint[] {
  if (input.view === 'choose') return [...CHOOSE_HINTS];
  const back: TeamHint = input.depth > 0 ? ['B', 'voltar'] : ['START', 'menu'];
  if (input.view === 'move') return [['✚', 'navegar'], ['A', 'trocar aqui'], ['B', 'cancelar']];
  if (input.view === 'bring') return [['✚', 'navegar'], ['A', 'trazer'], ['B', 'voltar']];
  if (input.view === 'state') return [back];
  return [['✚', 'navegar'], ['A', 'opções'], back];
}
