/**
 * Títulos de leitura (página, cartão, cabeçalho do LCD) em caixa de frase: o texto copiado em MAIÚSCULAS vira
 * "Progressão de XP"; siglas e nomes próprios ficam como se escrevem. O que já tem minúsculas fica como está. As
 * placas curtas continuam em MAIÚSCULAS (Press Start, PlateText): esta regra é só para os títulos em DotGothic.
 */
const KEEP = ['XP', 'TCG', 'NPC', 'NPCs', 'Pokémon', 'Beyond', 'Kanto'] as const;

const KEEP_RULES = KEEP.map(
  (word) =>
    [new RegExp(`(?<!\\p{L})${word.toLocaleLowerCase('pt-BR')}(?!\\p{L})`, 'gu'), word] as const,
);

export function readingTitle(text: string): string {
  if (text !== text.toLocaleUpperCase('pt-BR')) return text;
  let out = text.toLocaleLowerCase('pt-BR');
  for (const [rule, word] of KEEP_RULES) out = out.replace(rule, word);
  return out.charAt(0).toLocaleUpperCase('pt-BR') + out.slice(1);
}
