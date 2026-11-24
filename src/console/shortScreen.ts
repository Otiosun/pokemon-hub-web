/**
 * Tela baixa (F1): a altura útil de `#console-screen` abaixo deste limite (celular de 320×568 e 360×640, celular
 * deitado) — medida na própria tela, nunca na janela. A casca marca `data-short` nela e o CSS das telas lê esse
 * atributo (faixa de recado fixa de 52px, ficha com o chip 2D/3D único, doca compacta).
 */
export const SHORT_SCREEN_PX = 360;

export function isShortScreen(height: number): boolean {
  return height > 0 && height < SHORT_SCREEN_PX;
}

/**
 * O ▼ "tem mais" da barra de dicas pisca 3 vezes só na primeira vez em cada tela (F7): `seen` guarda as telas
 * (rota + sub-tela) em que ele já piscou. Puro: quem chama grava a chave depois de mostrar.
 */
export function moreShouldBlink(seen: ReadonlySet<string>, screenKey: string): boolean {
  return !seen.has(screenKey);
}
