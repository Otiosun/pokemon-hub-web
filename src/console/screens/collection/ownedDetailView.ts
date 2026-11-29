/**
 * Textos e regras de view da ficha do Pokémon do jogador como tela do console (sem React, testáveis em node).
 * As regras do motor (coleção, golpes, revisão esperada) ficam em src/features/collection; aqui só o que a tela diz.
 */

const RECORD_ROUTE = /^[/]pokemon[/][^/?#]+/;
const SKIP_OPTION = 'skip';
const SLOT_OPTION = /^slot-([1-4])$/;

/** Pokémon anterior/próximo na ordem da coleção, sem volta ao começo; fora da lista, nenhum. */
export function neighbourInstance(ids: readonly string[], current: string, step: -1 | 1): string | null {
  const at = ids.indexOf(current);
  if (at < 0) return null;
  return ids[at + step] ?? null;
}

/**
 * Opções do menu do golpe novo: os golpes atuais (placa curta "GOLPE n" + o nome do golpe em DotGothic, A5) e, no
 * fim, "NÃO APRENDER".
 */
export function moveChoiceOptions(choice: {
  moveDisplayName: string;
  currentMoves: readonly { slotNo: number; displayName: string }[];
}): { id: string; label: string; detail?: string }[] {
  return [
    ...choice.currentMoves.map((move) => ({
      id: `slot-${move.slotNo}`,
      label: `GOLPE ${move.slotNo}`,
      detail: move.displayName,
    })),
    { id: SKIP_OPTION, label: 'NÃO APRENDER' },
  ];
}

/** A opção escolhida vira o `replaceSlotNo` do resolve: o slot, null (não aprender) ou undefined (desconhecida). */
export function replaceSlotOfOption(id: string): number | null | undefined {
  if (id === SKIP_OPTION) return null;
  const match = SLOT_OPTION.exec(id);
  return match ? Number(match[1]) : undefined;
}

export function forgetMoveQuestion(oldMove: string, newMove: string): string {
  return `Esquecer ${oldMove} e aprender ${newMove}?`;
}

export function skipMoveQuestion(newMove: string): string {
  return `Manter moveset e não aprender ${newMove}?`;
}

export function detailTabs(): readonly ['RESUMO', 'GOLPES', 'DADOS'] {
  return ['RESUMO', 'GOLPES', 'DADOS'] as const;
}

/** A rota é uma ficha: /pokemon/<id> (a Box /pokemon não conta). */
export function isOwnedRecordRoute(route: string | null): boolean {
  return route !== null && RECORD_ROUTE.test(route);
}

export type ReturnContext = 'team' | 'journey' | 'box';

/** Para onde o B volta (as mesmas regras de antes: /team…, /jornada…, senão a Box). */
export function returnContext(href: string): ReturnContext {
  if (href === '/team' || href.startsWith('/team?')) return 'team';
  if (href === '/jornada' || href.startsWith('/jornada?')) return 'journey';
  return 'box';
}

/** Só quem devolve o retângulo do cartão (a Box e o Time, via shrinkTo) recebe a ficha encolhendo. */
export function shrinksOnReturn(context: ReturnContext): boolean {
  return context === 'box' || context === 'team';
}

/**
 * O que a ficha deixa na memória da Box ao voltar para ela: o cursor no Pokémon da ficha (também depois de ◀ ▶)
 * e a aba onde ele mora — a lista TODOS continua em TODOS.
 */
export function boxReturnMemory(
  currentTab: string | null,
  record: { instanceId: string; teamSlot: number | null; boxNo: number | null },
): { item: string; tab: string } {
  if (currentTab === 'TODOS') return { item: record.instanceId, tab: 'TODOS' };
  return { item: record.instanceId, tab: record.teamSlot !== null ? 'TIME' : `BOX ${record.boxNo ?? 1}` };
}

/**
 * O registro tem sprite de pixel próprio? Forma alternativa (`formSlug` diferente de `speciesSlug`, ex.: Mega) não
 * tem no catálogo do 2D (o registry devolve nenhuma fonte): o palco mostra o marcador da forma (C1).
 */
export function hasOwnSprite(formSlug: string | null, speciesSlug: string | null): boolean {
  return !(formSlug && speciesSlug && formSlug !== speciesSlug);
}

/**
 * O que o leitor de tela ouve ao virar a página da ficha (C6): o Pokémon do jogador (apelido, espécie e nº), não
 * a espécie da Pokédex — dois da mesma espécie se distinguem pelo apelido.
 */
export function recordAnnouncement(input: { nickname: string; species: string; dex: number | null }): string {
  if (input.dex === null) return `${input.nickname}, sem catálogo`;
  const number = `Nº ${String(input.dex).padStart(3, '0')}`;
  return input.nickname === input.species
    ? `${input.species}, ${number}`
    : `${input.nickname}, ${input.species} ${number}`;
}

/**
 * A tecla das setas na dica: as duas, só a que anda, ou nenhuma (sem vizinho, a seta do palco fica tracejada e a barra
 * não promete o que não acontece). Sem informação, as duas (o texto aprovado da etapa 3).
 */
export function neighbourArrows(neighbours?: { prev: boolean; next: boolean }): string | null {
  if (!neighbours || (neighbours.prev && neighbours.next)) return '◀ ▶';
  if (neighbours.prev) return '◀';
  if (neighbours.next) return '▶';
  return null;
}

export type OwnedDetailHint = readonly [key: string, action: string, only?: 'touch' | 'desk'];

/**
 * Dicas da ficha (protótipo SCREENS.mon: "◀ ▶ outro Pokémon ▲ ▼ 2D/3D A girar B voltar"): A só promete girar no
 * 2D; com o menu de escolha (ou o SIM/NÃO) aberto, ▲▼ escolhem, A confirma e B volta (M5). No celular, o ✚ resume as setas e o B fica sempre.
 */
export function ownedDetailHints(input: {
  view: '2d' | '3d-ready' | '3d-busy' | 'choose' | 'state';
  /** Quem tem vizinho no contexto (Box, Time, Jornada): a dica só promete a seta que anda (r3). */
  neighbours?: { prev: boolean; next: boolean };
}): OwnedDetailHint[] {
  if (input.view === 'state') return [['B', 'voltar']];
  if (input.view === 'choose') return [['▲▼', 'escolher'], ['A', 'confirmar'], ['B', 'voltar']];
  const arrows = neighbourArrows(input.neighbours);
  return [
    ['✚', arrows ? 'Pokémon·2D/3D·dados' : '2D/3D·dados', 'touch'],
    ['B', 'voltar', 'touch'],
    ...(arrows ? [[arrows, 'Pokémon'] as OwnedDetailHint] : []),
    ['▲', '2D/3D'],
    ['▼', 'dados'],
    ...(input.view === '2d' ? [['A', 'girar'] as OwnedDetailHint] : []),
    ['B', 'voltar', 'desk'],
  ];
}

/**
 * A ficha grava a memória da Box (A18)? Só no contexto da Box e nunca na montagem aberta pela própria Box (ela já
 * gravou o Pokémon e a aba no clique que abriu a ficha); a montagem que veio de ◀ ▶ e a troca de Pokémon gravam.
 */
export function writesBoxMemory(input: {
  context: ReturnContext;
  mounting: boolean;
  arrivedByTurn: boolean;
}): boolean {
  if (input.context !== 'box') return false;
  return !input.mounting || input.arrivedByTurn;
}

/**
 * A ponta de cima de um cartão alto que sobra na borda do rolável da ficha some inteira (F9)? Rolando à vontade, a
 * regra aprovada da etapa 3: o cartão já passou da borda e sobra até 48px. Com um diálogo aberto (A3), o pé de um
 * cartão que perdeu a cabeça sob a máscara de 12px some inteiro até duas linhas (96px) — nenhuma fatia sobre o diálogo.
 */
export function topEdgeSliver(
  box: { top: number; bottom: number },
  viewTop: number,
  dialogOpen: boolean,
): boolean {
  const below = box.bottom - viewTop;
  if (dialogOpen) return box.top < viewTop + 12 && below > 0 && below <= 96;
  return box.top < viewTop && below > 0 && below <= 48;
}
