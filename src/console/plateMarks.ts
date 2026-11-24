/**
 * Placa com acento (G6): o Press Start 2P desenha as maiúsculas acentuadas achatadas (parecem minúsculas). A placa
 * escreve a letra base no Press Start e o acento vira uma marca de pixel desenhada por CSS (plate-text.css).
 * Só maiúsculas: "POKéMON" (o é minúsculo da marca) e qualquer minúscula ficam com o glifo da fonte.
 */
export type PlateMark = 'acute' | 'grave' | 'circ' | 'tilde' | 'cedilla';
export type PlatePart = string | { base: string; mark: PlateMark };

const MARKS: Readonly<Record<string, PlateMark>> = {
  '́': 'acute',
  '̀': 'grave',
  '̂': 'circ',
  '̃': 'tilde',
  '̧': 'cedilla',
};

function markOf(char: string): { base: string; mark: PlateMark } | null {
  // letra maiúscula (tem minúscula diferente dela) com um acento só
  if (char === char.toLowerCase()) return null;
  const parts = char.normalize('NFD');
  if (parts.length !== 2) return null;
  const base = parts[0] ?? '';
  const mark = MARKS[parts[1] ?? ''];
  if (!mark || !/^[A-Z]$/.test(base)) return null;
  return { base, mark };
}

/**
 * A marca "POKÉ" (POKÉDEX, POKÉMON BEYOND) fica com o glifo da própria fonte: é a forma que o dono aprovou na
 * etapa 1 (K2). Só o É logo depois de "POK".
 */
const BRAND = /POK$/;

/** O texto da placa em pedaços: texto comum e letras com marca. Sem acento, um pedaço só (o texto inteiro). */
export function plateParts(text: string): PlatePart[] {
  const out: PlatePart[] = [];
  let run = '';
  for (const char of text) {
    const marked = char === 'É' && BRAND.test(run) ? null : markOf(char);
    if (!marked) {
      run += char;
      continue;
    }
    if (run) out.push(run);
    run = '';
    out.push(marked);
  }
  if (run || out.length === 0) out.push(run);
  return out;
}

/** A placa precisa de marca desenhada? */
export function hasPlateMark(text: string): boolean {
  return plateParts(text).some((part) => typeof part !== 'string');
}
