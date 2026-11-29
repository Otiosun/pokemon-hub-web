/**
 * As 25 naturezas em português, só para exibir na ficha (D8): o motor continua mandando o nome em inglês e nada
 * dele muda. Nome desconhecido (ou já em português) aparece como veio.
 */
const NATURES: Readonly<Record<string, string>> = {
  adamant: 'Firme',
  bashful: 'Acanhada',
  bold: 'Ousada',
  brave: 'Corajosa',
  calm: 'Calma',
  careful: 'Cuidadosa',
  docile: 'Dócil',
  gentle: 'Gentil',
  hardy: 'Destemida',
  hasty: 'Apressada',
  impish: 'Travessa',
  jolly: 'Alegre',
  lax: 'Desleixada',
  lonely: 'Solitária',
  mild: 'Branda',
  modest: 'Modesta',
  naive: 'Ingênua',
  naughty: 'Marota',
  quiet: 'Quieta',
  quirky: 'Peculiar',
  rash: 'Imprudente',
  relaxed: 'Relaxada',
  sassy: 'Atrevida',
  serious: 'Séria',
  timid: 'Tímida',
};

export function natureLabel(name: string): string {
  return NATURES[name.trim().toLowerCase()] ?? name;
}

/** Quantas naturezas a tabela cobre (as 25 do jogo). */
export const NATURE_COUNT = Object.keys(NATURES).length;
