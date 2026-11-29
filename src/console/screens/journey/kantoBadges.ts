/** As 8 insígnias de Kanto em pixel 16 × 16 (G10): o = contorno ink, f = cor, d = cor escura, h = brilho. */
export const KANTO_BADGE_PIXELS: Readonly<Record<string, readonly string[]>> = {
  boulder: [
    '................',
    '.....oooooo.....',
    '....offffffo....',
    '...offffffffo...',
    '..offhhffffffo..',
    '.offhfffffffffo.',
    '.offhfffffffffo.',
    '.offffffffffffo.',
    '.offffffffffffo.',
    '.offffffffffffo.',
    '.offffffffffffo.',
    '..offffffffffo..',
    '...offffffffo...',
    '....offffffo....',
    '.....oooooo.....',
    '................',
  ],
  cascade: [
    '................',
    '................',
    '.......oo.......',
    '......offo......',
    '......offo......',
    '.....offffo.....',
    '....offffffo....',
    '...offfhffffo...',
    '...offhfffffo...',
    '..offfhffffffo..',
    '..offffffffffo..',
    '...offffffffo...',
    '...offffffffo...',
    '....ooffffoo....',
    '......oooo......',
    '................',
  ],
  thunder: [
    '................',
    '................',
    '...o...oo...o...',
    '..ofoooffooofo..',
    '...offoffoffo...',
    '...offffffffo...',
    '...oofhhfffoo...',
    '..offffffffffo..',
    '..offffffffffo..',
    '...ooffffffoo...',
    '...offffffffo...',
    '...offoffoffo...',
    '..ofoooffooofo..',
    '...o...oo...o...',
    '................',
    '................',
  ],
  rainbow: [
    '................',
    '......oooo......',
    '.....offffo.....',
    '...ooffhfffoo...',
    '..offffffffffo..',
    '.offffffffffffo.',
    '.offhffddfffffo.',
    '.offffddddffffo.',
    '.offffddddffffo.',
    '..oofffddfffoo..',
    '..offffffffffo..',
    '..offffffffffo..',
    '...offffffffo...',
    '....offooffo....',
    '.....oo..oo.....',
    '................',
  ],
  soul: [
    '...oooo..oooo...',
    '..offffooffffo..',
    '.offffffffffffo.',
    'offffffffffffffo',
    'offffhfffffffffo',
    'offfhffffffffffo',
    'offfhffffffffffo',
    '.offffffffffffo.',
    '.offffffffffffo.',
    '..offffffffffo..',
    '...offffffffo...',
    '....offffffo....',
    '.....offffo.....',
    '......offo......',
    '.......oo.......',
    '................',
  ],
  marsh: [
    '................',
    '.....oooooo.....',
    '....offffffo....',
    '...offffffffo...',
    '..offhfffffffo..',
    '.offhfddddffffo.',
    '.offfddffddfffo.',
    '.offfdffffdfffo.',
    '.offfdffffdfffo.',
    '.offfddffddfffo.',
    '.offffddddffffo.',
    '..offffffffffo..',
    '...offffffffo...',
    '....offffffo....',
    '.....oooooo.....',
    '................',
  ],
  volcano: [
    '................',
    '......o.........',
    '.....ofo........',
    '....offo........',
    '....offfoo......',
    '....offfffo.....',
    '...offfffffo....',
    '...offffffffo...',
    '..offffffffffo..',
    '..offfhffffffo..',
    '..offfhffffffo..',
    '..offffffffffo..',
    '...offffffffo...',
    '....offffffo....',
    '.....offffo.....',
    '......oooo......',
  ],
  earth: [
    '................',
    '.......oo.......',
    '......offo......',
    '..ooooffffoooo..',
    '.offffffffffffo.',
    '.offffhfffffffo.',
    '..offhfffffffo..',
    '...offffffffo...',
    '...offffffffo...',
    '..offffffffffo..',
    '.offffffffffffo.',
    '.offffffffffffo.',
    '..ooooffffoooo..',
    '......offo......',
    '.......oo.......',
    '................',
  ],
};
export type BadgeInk = 'o' | 'f' | 'd' | 'h';

/**
 * O desenho de uma camada (uma letra do mapa) como caminho SVG: cada sequência de pixels iguais numa linha vira um
 * retângulo de 1px de altura (crispEdges). `dashed`: só os pixels de casa par (x + y), o contorno tracejado da
 * insígnia que ainda não foi conquistada.
 */
export function badgeLayerPath(rows: readonly string[], ink: BadgeInk, dashed = false): string {
  const parts: string[] = [];
  rows.forEach((row, y) => {
    if (dashed) {
      for (let x = 0; x < row.length; x += 1) {
        if (row[x] === ink && (x + y) % 2 === 0) parts.push(`M${x} ${y}h1v1h-1z`);
      }
      return;
    }
    let x = 0;
    while (x < row.length) {
      if (row[x] !== ink) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < row.length && row[x] === ink) x += 1;
      parts.push(`M${start} ${y}h${x - start}v1h-${x - start}z`);
    }
  });
  return parts.join('');
}

/** O mapa da insígnia (a desconhecida usa a forma redonda do Pântano, na cor neutra). */
export function badgePixels(key: string): readonly string[] {
  return KANTO_BADGE_PIXELS[key] ?? KANTO_BADGE_PIXELS.marsh ?? [];
}
