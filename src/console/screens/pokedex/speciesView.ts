/** Funções puras da ficha da espécie como tela do console (palco, vizinhos e LCD). */
import { neighbourArrows } from '../collection/ownedDetailView';

export const SPECIES_TOTAL = 386;
const SPECIES_ROUTE = /^[/]pokedex[/][0-9]+(?:[?#/]|$)/;

export type SpeciesDiscovery = 'unknown' | 'seen' | 'caught';
export type StageKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
/** 'move': a tecla não é do palco (o cursor desce para os dados). */
export type StageAction = 'prev' | 'next' | 'toggle-view' | 'move';

export function padDex(dex: number): string {
  return String(dex).padStart(3, '0');
}

/** Número vizinho, sem volta ao começo (1 − 1 e 386 + 1 não existem), como o Hub faz hoje. */
export function neighbourDex(dex: number, step: -1 | 1): number | null {
  const next = dex + step;
  return next >= 1 && next <= SPECIES_TOTAL ? next : null;
}

/** ◀ anterior, ▶ próximo, ▲ alterna 2D/3D (protótipo: visualKey); ▼ é do cursor (desce para os dados). */
export function stageKeyAction(key: StageKey): StageAction {
  if (key === 'ArrowLeft') return 'prev';
  if (key === 'ArrowRight') return 'next';
  if (key === 'ArrowUp') return 'toggle-view';
  return 'move';
}

/** LCD da ficha. Desconhecido nunca mostra nome nem tipos. */
export function speciesLcd(input: {
  dex: number;
  name: string;
  discovery: SpeciesDiscovery;
  types: string[];
}): { title: string; text: string } {
  const number = `Nº ${padDex(input.dex)}`;
  if (input.discovery === 'unknown')
    return { title: `${number} ???`, text: 'Registro não identificado.' };
  // O nome reserva da ficha ("Nº 150", sem nome no cache) não repete o número.
  const name = input.name.trim();
  const title = name && name !== number ? `${number} ${name.toUpperCase()}` : number;
  const state = input.discovery === 'caught' ? 'capturado' : 'avistado';
  if (input.types.length === 0)
    return { title, text: `${state[0]?.toUpperCase()}${state.slice(1)}.` };
  return { title, text: `${input.types.join(' · ')} · ${state}.` };
}

/** A rota é uma ficha: /pokedex/<número> (o índice /pokedex/ não conta). */
export function isSpeciesRoute(route: string | null): boolean {
  if (route === null) return false;
  return SPECIES_ROUTE.test(route);
}

/** Segurar ▲ não alterna de novo; segurar ◀ ▶ anda no máximo a cada STAGE_REPEAT_MS (Ruling 3). */
export const STAGE_REPEAT_MS = 250;

export function acceptStageKey(input: {
  action: StageAction;
  repeat: boolean;
  now: number;
  /** Quando a última troca de espécie aceita aconteceu (null = nenhuma). */
  lastAt: number | null;
}): boolean {
  if (input.action === 'move') return true;
  if (!input.repeat) return true;
  if (input.action === 'toggle-view') return false;
  return input.lastAt === null || input.now - input.lastAt >= STAGE_REPEAT_MS;
}

/**
 * Clique num link ◀ ▶ (teclado, toque ou mouse, Q7): só o clique primário sem modificadores vira a página — o
 * botão do meio e Ctrl/Meta/Shift/Alt ficam com o navegador (nova aba/janela). Também no toque, uma troca no
 * máximo a cada STAGE_REPEAT_MS: o clique cedo demais é bloqueado (a página não muda).
 */
export function pageTurnDecision(input: {
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  now: number;
  lastAt: number | null;
}): 'turn' | 'block' | 'native' {
  if (input.button !== 0 || input.ctrlKey || input.metaKey || input.shiftKey || input.altKey) return 'native';
  if (input.lastAt !== null && input.now - input.lastAt < STAGE_REPEAT_MS) return 'block';
  return 'turn';
}

export type HintTuple = readonly [key: string, action: string, only?: 'touch' | 'desk'];
/** 2D; 3D com o modelo na tela; 3D carregando, indisponível ou com erro. */
export type StageView = '2d' | '3d-ready' | '3d-busy';

/**
 * Dicas da ficha por estado: A só promete girar no 2D; ▼ leva aos dados. No celular (direcional escondido, só
 * duas dicas) aparecem o ✚ que resume as setas e o B, sempre (M5); no computador o B fica no fim.
 */
export function speciesHints(input: {
  authenticated: boolean;
  discovered: boolean;
  view: StageView;
  /** Quem tem vizinho (Nº 001 não tem anterior): a dica só promete a seta que anda (r3). */
  neighbours?: { prev: boolean; next: boolean };
}): HintTuple[] {
  const back: HintTuple = ['B', 'voltar'];
  if (!input.authenticated) return [back];
  const touchBack: HintTuple = ['B', 'voltar', 'touch'];
  const deskBack: HintTuple = ['B', 'voltar', 'desk'];
  const arrows: HintTuple = [neighbourArrows(input.neighbours) ?? '◀ ▶', 'espécie'];
  if (!input.discovered) return [['✚', 'espécie', 'touch'], touchBack, arrows, deskBack];
  return [
    ['✚', 'espécie·2D/3D·dados', 'touch'],
    touchBack,
    arrows,
    ['▲', '2D/3D'],
    ['▼', 'dados'],
    ...(input.view === '2d' ? [['A', 'girar'] as HintTuple] : []),
    deskBack,
  ];
}

/** Dica de arrastar o 3D: com mouse, a roda dá zoom; no toque só o arrasto de lado gira (a vertical rola, M7). */
export function stageDragHint(finePointer: boolean): string {
  return finePointer ? 'Arraste para girar · roda para zoom' : 'Arraste de lado para girar · pinça para zoom';
}

/** O que o leitor de tela ouve ao virar a página para outra espécie (X2). Desconhecido não revela o nome. */
export function speciesAnnouncement(input: { dex: number; name: string; discovered: boolean }): string {
  const number = `Nº ${padDex(input.dex)}`;
  if (!input.discovered) return `${number} desconhecido`;
  const name = input.name.trim();
  return name && name !== number ? `${number} ${name}` : number;
}

/**
 * Uma frase só para a região viva (Q10): "Nº 002 Ivysaur. Preparando o modelo 3D." — cada parte termina em
 * ponto quando vem outra depois; partes vazias saem.
 */
export function joinAnnouncements(parts: readonly string[]): string {
  const kept = parts.map((part) => part.trim()).filter(Boolean);
  return kept.map((part, index) => (index < kept.length - 1 && !/[.!?]$/.test(part) ? `${part}.` : part)).join(' ');
}

/**
 * Altura da arte na linha evolutiva (Q5): o maior recorte visível da linha vezes a escala da linha, com piso de
 * 48px — a caixa acompanha o sprite em vez de sobrar 2/3 de branco. Sem medidas (ou sem escala), null (a caixa
 * padrão do CSS).
 */
export const SEAT_MIN_PX = 48;

export function seatHeight(croppedHeights: readonly number[], scale: number | null): number | null {
  if (scale === null || !Number.isFinite(scale) || croppedHeights.length === 0) return null;
  return Math.max(SEAT_MIN_PX, Math.ceil(Math.max(...croppedHeights) * scale));
}

/**
 * Faixa que esconde a linha cortada pela borda de baixo da coluna de dados (Q6): quanto da linha cortada
 * aparece (de cima dela até a borda). Nada cortado, ou a peça é mais alta que `max` (um cartão): 0.
 */
export function foldHeight(
  visibleBottom: number,
  atoms: readonly { top: number; bottom: number }[],
  max: number,
): number {
  for (const atom of atoms) {
    if (atom.top < visibleBottom && atom.bottom > visibleBottom) {
      const shown = visibleBottom - atom.top;
      return atom.bottom - atom.top <= max ? Math.round(shown) : 0;
    }
  }
  return 0;
}

/** Condição da evolução em duas linhas centradas (P4): a primeira palavra em cima ("Nível"), o resto embaixo ("16"). */
export function conditionLines(condition: string): string[] {
  const text = condition.trim();
  const space = text.indexOf(' ');
  if (space < 0) return [text];
  return [text.slice(0, space), text.slice(space + 1).trim()];
}

/** Aquecer o 3D (baixar three e o modelo) só com intenção, e nunca com economia de dados ou rede lenta. */
export function shouldWarm3d(input: {
  intent: boolean;
  saveData: boolean;
  effectiveType: string | null | undefined;
}): boolean {
  if (!input.intent || input.saveData) return false;
  return !/^(slow-2g|2g|3g)$/.test(input.effectiveType ?? '');
}

/**
 * Escala do sprite de pixel no palco: o maior inteiro (até `max`) que cabe na caixa; se nem 1× cabe, encolhe
 * só o necessário. Sem medida (imagem ainda sem tamanho), 1.
 */
export function spriteScale(input: {
  width: number;
  height: number;
  boxWidth: number;
  boxHeight: number;
  max: number;
}): number {
  if (input.width <= 0 || input.height <= 0) return 1;
  const fit = Math.min(input.boxWidth / input.width, input.boxHeight / input.height);
  if (fit < 1) return Math.max(0.1, Math.floor(fit * 100) / 100);
  return Math.max(1, Math.min(Math.floor(fit), Math.floor(input.max)));
}

export type Bounds = { left: number; top: number; width: number; height: number };

/** Caixa dos pixels não transparentes (alfa > 0) de uma imagem RGBA; null se a imagem é toda transparente. */
export function visibleBounds(data: ArrayLike<number>, width: number, height: number): Bounds | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) === 0) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

/**
 * Escala inteira do sprite medida pelo recorte visível (sem a sobra transparente do PNG, P1) e o deslocamento
 * (em px já escalados) que leva o pé do recorte até a âncora e o centro do recorte até o meio. Sem recorte
 * (imagem sem CORS), o quadro inteiro.
 */
export function spriteFit(input: {
  width: number;
  height: number;
  bounds: Bounds | null;
  boxWidth: number;
  boxHeight: number;
  max: number;
}): { scale: number; offsetX: number; offsetY: number } {
  const box = input.bounds ?? { left: 0, top: 0, width: input.width, height: input.height };
  const scale = spriteScale({
    width: box.width,
    height: box.height,
    boxWidth: input.boxWidth,
    boxHeight: input.boxHeight,
    max: input.max,
  });
  if (!input.bounds) return { scale, offsetX: 0, offsetY: 0 };
  const below = input.height - (box.top + box.height);
  const centre = box.left + box.width / 2;
  return {
    scale,
    offsetX: Math.round((input.width / 2 - centre) * scale),
    offsetY: Math.round(below * scale),
  };
}

export type EvolutionNodeView = {
  known: boolean;
  name: string;
  showSprite: boolean;
  lcdTitle: string;
  ariaLabel: string;
  href: string;
};

/**
 * Um cartão da linha evolutiva (EV, decisão do dono): espécie que o jogador ainda não descobriu aparece como
 * o desconhecido do índice — "?" sem imagem, "???", rótulo sem nome —, mas o link continua (ele abre a ficha
 * desconhecida, que também esconde tudo).
 */
export function evolutionNodeView(
  species: { dex: number; name: string },
  isKnown: (dex: number) => boolean,
): EvolutionNodeView {
  const number = `Nº ${padDex(species.dex)}`;
  const href = `/pokedex/${padDex(species.dex)}`;
  if (!isKnown(species.dex)) {
    return {
      known: false,
      name: '???',
      showSprite: false,
      lcdTitle: `${number} ???`,
      ariaLabel: `Abrir registro desconhecido número ${species.dex}`,
      href,
    };
  }
  return {
    known: true,
    name: species.name,
    showSprite: true,
    lcdTitle: `${number} ${species.name.toUpperCase()}`,
    ariaLabel: `Abrir ${species.name}, número ${species.dex}`,
    href,
  };
}

type EvolutionInput = {
  species: { dex: number; name: string };
  conditions: string[];
  children: EvolutionInput[];
};

export type EvolutionTreeView = {
  dex: number;
  node: EvolutionNodeView;
  /** As condições entre um nó e o seguinte continuam visíveis. */
  conditions: string[];
  children: EvolutionTreeView[];
};

/** A árvore inteira já decidida (nada do nó escondido passa adiante). */
export function evolutionTreeView(tree: EvolutionInput, isKnown: (dex: number) => boolean): EvolutionTreeView {
  return {
    dex: tree.species.dex,
    node: evolutionNodeView(tree.species, isKnown),
    conditions: [...tree.conditions],
    children: tree.children.map((child) => evolutionTreeView(child, isKnown)),
  };
}
