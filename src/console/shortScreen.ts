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
 * A marca `data-short` depois de uma medida (A10). Sem campo focado, vale a medida. Com um campo focado, o teclado do
 * celular encolhe a tela: a marca não aparece no meio da digitação (code-r5), mas sai quando a tela volta a crescer
 * (o teclado fechou sem tirar o foco); girar o celular (a largura muda) remede sempre.
 */
export function nextShortMark(input: {
  height: number;
  current: boolean;
  editableFocused: boolean;
  widthChanged: boolean;
}): boolean {
  const measured = isShortScreen(input.height);
  if (!input.editableFocused || input.widthChanged) return measured;
  return input.current && measured;
}

/**
 * O ▼ "tem mais" da barra de dicas pisca 3 vezes só na primeira vez em cada tela (F7): `seen` guarda as telas
 * (rota + sub-tela) em que ele já piscou. Puro: quem chama grava a chave depois de mostrar.
 */
export function moreShouldBlink(seen: ReadonlySet<string>, screenKey: string): boolean {
  return !seen.has(screenKey);
}
