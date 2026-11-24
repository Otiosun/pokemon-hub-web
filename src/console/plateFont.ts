/**
 * Fonte da placa: Press Start 2P para placa curta MAIÚSCULA — com acento também (G6: a letra base no Press Start e o
 * acento desenhado em pixel, `PlateText`). Texto com minúscula não é placa: sai em DotGothic. "POKé" é a exceção da
 * marca (o é minúsculo do Press Start).
 */
export function plateFont(text: string): 'pixel' | 'game' {
  const plain = text.replaceAll('POKé', 'POKE');
  return plain !== plain.toUpperCase() ? 'game' : 'pixel';
}

/** Classe da placa do console: `cs-plate` (Press Start) ou `cs-plate is-game` (DotGothic, texto com minúscula). */
export function plateClass(text: string): string {
  return plateFont(text) === 'game' ? 'cs-plate is-game' : 'cs-plate';
}
