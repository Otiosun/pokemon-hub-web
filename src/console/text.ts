/** "MECÂNICA" → "Mecânica": a primeira letra maiúscula e o resto minúsculo, com os acentos do português. */
export function sentenceCase(text: string): string {
  const lower = text.toLocaleLowerCase('pt-BR');
  return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
}
