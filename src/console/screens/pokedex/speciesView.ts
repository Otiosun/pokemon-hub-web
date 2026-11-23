/** Funções puras da ficha da espécie como tela do console (palco, vizinhos e LCD). */

export const SPECIES_TOTAL = 386;

export type SpeciesDiscovery = 'unknown' | 'seen' | 'caught';
export type StageKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
export type StageAction = 'prev' | 'next' | 'toggle-view';

export function padDex(dex: number): string {
  return String(dex).padStart(3, '0');
}

/** Número vizinho, sem volta ao começo (1 − 1 e 386 + 1 não existem), como o Hub faz hoje. */
export function neighbourDex(dex: number, step: -1 | 1): number | null {
  const next = dex + step;
  return next >= 1 && next <= SPECIES_TOTAL ? next : null;
}

/** ◀ anterior, ▶ próximo; ▲ e ▼ alternam 2D/3D (protótipo: visualKey). */
export function stageKeyAction(key: StageKey): StageAction {
  if (key === 'ArrowLeft') return 'prev';
  if (key === 'ArrowRight') return 'next';
  return 'toggle-view';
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
