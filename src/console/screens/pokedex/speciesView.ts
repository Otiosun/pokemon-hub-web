/** Funções puras da ficha da espécie como tela do console (palco, vizinhos e LCD). */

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

export type HintTuple = readonly [key: string, action: string, only?: 'touch'];
/** 2D; 3D com o modelo na tela; 3D carregando, indisponível ou com erro. */
export type StageView = '2d' | '3d-ready' | '3d-busy';

/**
 * Dicas da ficha por estado: A só promete girar no 2D; ▼ leva aos dados; no celular (direcional escondido)
 * a primeira dica é o ✚ que resume as setas.
 */
export function speciesHints(input: {
  authenticated: boolean;
  discovered: boolean;
  view: StageView;
}): HintTuple[] {
  const back: HintTuple = ['B', 'voltar'];
  if (!input.authenticated) return [back];
  if (!input.discovered) return [['✚', 'espécie', 'touch'], ['◀ ▶', 'espécie'], back];
  return [
    ['✚', 'espécie·2D/3D·dados', 'touch'],
    ['◀ ▶', 'espécie'],
    ['▲', '2D/3D'],
    ['▼', 'dados'],
    ...(input.view === '2d' ? [['A', 'girar'] as HintTuple] : []),
    back,
  ];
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
