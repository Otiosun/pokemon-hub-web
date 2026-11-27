/**
 * Textos e regras de view da Box como tela do console (sem React, testáveis em node).
 * As regras do motor (filtros, último membro, mover) ficam em src/features/collection; aqui só o que a tela diz.
 */

export type BoxCardInput = {
  nickname: string;
  species: string;
  level: number;
  /** 'TIME' ou 'BOX n' (OwnedPokemonView.box). */
  box: string;
  teamSlot: number | null;
  shiny: boolean;
  catalogResolved: boolean;
};

export type BoxSex = 'M' | 'F' | '—';

const UNAVAILABLE = 'REGISTRO INDISPONÍVEL';

export function sexLabel(sex: BoxSex): string {
  if (sex === 'M') return 'Macho';
  if (sex === 'F') return 'Fêmea';
  return 'Sem sexo registrado';
}

export function sexGlyph(sex: BoxSex): string {
  if (sex === 'M') return '♂';
  if (sex === 'F') return '♀';
  return '—';
}

function place(input: Pick<BoxCardInput, 'box' | 'teamSlot'>): string {
  return input.teamSlot !== null ? `Time · espaço ${input.teamSlot}` : input.box;
}

/** LCD com o cursor num Pokémon: apelido e nível no título; espécie (se diferente), lugar e shiny no texto. */
export function boxCardLcd(input: BoxCardInput): { title: string; text: string } {
  if (!input.catalogResolved) {
    return { title: UNAVAILABLE, text: `Nv${input.level} · ${place(input)}` };
  }
  const parts = [
    ...(input.species !== input.nickname ? [input.species] : []),
    place(input),
    ...(input.shiny ? ['✦ shiny'] : []),
  ];
  return { title: `${input.nickname.toUpperCase()} Nv${input.level}`, text: parts.join(' · ') };
}

/**
 * O que o leitor de tela ouve de um Pokémon da Box (X2): o cartão abre o menu de opções, então "Opções de {apelido}",
 * e depois espécie, nível, sexo, onde ele está (no Time, posição N, ou na Box N), PS atual/máximo, brilhante e caído.
 */
export function boxCardAria(
  input: BoxCardInput & { sex: BoxSex; currentHp: number; maxHp: number | null; fainted: boolean },
): string {
  return [
    `Opções de ${input.nickname}`,
    input.species,
    `nível ${input.level}`,
    sexLabel(input.sex),
    input.teamSlot !== null ? `no Time, posição ${input.teamSlot}` : `na ${input.box.replace(/^BOX/, 'Box')}`,
    input.maxHp === null ? `PS ${input.currentHp}` : `PS ${input.currentHp} de ${input.maxHp}`,
    ...(input.shiny ? ['brilhante'] : []),
    ...(input.fainted ? ['caído'] : []),
  ].join(', ');
}

export type MoveTarget = { kind: 'TEAM' | 'BOX'; boxNo: number | null; slotNo: number };

/** Mensagem de sucesso de mover (os mesmos textos de antes): troca, ou destino vazio no Time ou na Box. */
export function moveOutcomeMessage(input: { nick: string; occupant: string | null; target: MoveTarget }): string {
  if (input.occupant) return `${input.nick} e ${input.occupant} trocaram de posição.`;
  const where =
    input.target.kind === 'TEAM'
      ? `Time · espaço ${input.target.slotNo}`
      : `Box ${input.target.boxNo} · espaço ${input.target.slotNo}`;
  return `${input.nick} foi movido para ${where}.`;
}

/**
 * Abas do Time e das Boxes: TIME, as Boxes até a última ocupada e mais uma vazia depois dela (o destino novo
 * sempre existe, como o "›" sem limite de antes). Sem nenhuma Box ocupada: TIME e BOX 1.
 */
export function boxTabs(boxes: readonly number[]): string[] {
  const last = boxes.reduce((max, no) => (Number.isInteger(no) && no > max ? no : max), 0);
  return ['TIME', ...Array.from({ length: last + 1 }, (_, index) => `BOX ${index + 1}`)];
}

/** Número da Box de uma aba ('BOX 3' → 3), ou null (TIME, TODOS). */
export function boxNoOfTab(tab: string): number | null {
  const match = /^BOX (\d+)$/.exec(tab);
  return match ? Number(match[1]) : null;
}

/**
 * ◀ ▶ na linha de abas: anda uma aba, dando a volta; uma aba que sumiu recomeça do começo. As abas desabilitadas
 * (TODOS durante o MOVER, M3) ficam na faixa mas o passo as pula.
 */
export function tabFromStep(
  tabs: readonly string[],
  current: string,
  step: 1 | -1,
  disabled: readonly string[] = [],
): string {
  const open = tabs.filter((tab) => !disabled.includes(tab));
  const at = open.indexOf(current);
  if (at < 0) return open[0] ?? current;
  return open[(at + step + open.length) % open.length] ?? current;
}

/**
 * Trocar de aba apaga o recado solto (cancelado, bloqueado), mas não um recado com DESFAZER, nem durante o mover
 * ou o salvar — nem quando quem troca a aba pede para manter (MOVER a partir de TODOS diz "X selecionado").
 */
export function tabChangeClearsMessage(input: {
  hasUndo: boolean;
  moving: boolean;
  saving: boolean;
  keepMessage: boolean;
}): boolean {
  return !input.keepMessage && !input.hasUndo && !input.moving && !input.saving;
}

export type BoxHint = readonly [key: string, action: string, only?: 'touch'];

/** Com o menu de escolha aberto (M5): ▲▼ escolhem, A confirma, B volta. */
const CHOOSE: readonly BoxHint[] = [
  ['▲▼', 'escolher'],
  ['A', 'confirmar'],
  ['B', 'voltar'],
];

function back(depth: number): BoxHint {
  return depth > 0 ? ['B', 'voltar'] : ['START', 'menu'];
}

/** Dicas da Box por estado (protótipo party: "A opções B voltar"; mover: "A trocar aqui B cancelar"). */
export function boxHints(input: {
  view: 'grid' | 'move' | 'filters' | 'state' | 'empty' | 'choose';
  depth: number;
}): BoxHint[] {
  if (input.view === 'choose') return [...CHOOSE];
  if (input.view === 'move') return [['✚', 'navegar'], ['A', 'trocar aqui'], ['B', 'cancelar']];
  if (input.view === 'filters') return [['◀ ▶', 'mudar'], ['B', 'ver resultados'], ['A', 'mudar', 'touch']];
  if (input.view === 'state') return [back(input.depth)];
  if (input.view === 'empty') return [['✚', 'navegar'], back(input.depth)];
  return [['✚', 'navegar'], ['A', 'opções'], back(input.depth)];
}

/** Barra de HP do protótipo: fração e cor (verde > 1/2, amarelo > 1/5, vermelho). Sem HP máximo: cheia. */
export function hpGauge(current: number, max: number | null): { ratio: number; tone: 'ok' | 'mid' | 'low' } {
  if (max === null || max <= 0) return { ratio: 1, tone: 'ok' };
  const ratio = Math.min(1, Math.max(0, current / max));
  return { ratio, tone: ratio > 0.5 ? 'ok' : ratio > 0.2 ? 'mid' : 'low' };
}
