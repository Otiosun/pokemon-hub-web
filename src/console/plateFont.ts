/**
 * Fonte da placa (lição E7/F5): Press Start 2P não tem as letras acentuadas (À–ÿ). Placa com acento sai em DotGothic;
 * "POKé" é a única exceção (o é minúsculo da marca está no Press Start).
 */
export function plateFont(text: string): 'pixel' | 'game' {
  return /[\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff]/.test(text.replaceAll('POKé', 'POKE')) ? 'game' : 'pixel';
}

/** Classe da placa do console: `cs-plate` (Press Start) ou `cs-plate is-game` (DotGothic). */
export function plateClass(text: string): string {
  return plateFont(text) === 'game' ? 'cs-plate is-game' : 'cs-plate';
}
