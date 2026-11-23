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
  const title = input.name ? `${number} ${input.name.toUpperCase()}` : number;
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
