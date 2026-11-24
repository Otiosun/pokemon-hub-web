/**
 * A vitrine em repouso termina numa fileira inteira (lição da etapa 4: a primeira tela acaba em item inteiro, nunca
 * numa fatia). Os cartões das Gamepasses ficam no tamanho deles; só o cartão de abertura ("Sobre as Gamepasses", a
 * 1ª fileira, uma faixa de arte) cresce o que falta para a borda de baixo cair logo depois de uma fileira inteira.
 *
 * Tudo em px a partir do alto da tela, rolagem 0: `fold` é a altura da tela, `top` o alto da grade, `aboutMin` a
 * altura natural do cartão de abertura, `rows` o pé de cada fileira de Gamepasses medido com o cartão de abertura
 * na altura natural, e `gap` o vão entre as fileiras. Devolve a altura do cartão de abertura, ou null para deixá-lo
 * como está (nada a fazer, ou faltaria espaço até para ele).
 */
export const FIT_FOOT = 8;

export function aboutFit(input: {
  fold: number;
  top: number;
  aboutMin: number;
  rows: readonly number[];
  gap: number;
}): number | null {
  const { fold, top, aboutMin, rows, gap } = input;
  // o pé da fileira inteira mais baixa fica a FIT_FOOT px da borda (a sombra e um respiro à vista) e a fileira
  // seguinte começa abaixo da borda: o pé nunca passa de gap − 1, para não sobrar fatia
  const target = fold - Math.min(FIT_FOOT, Math.max(0, gap - 1));
  const aboutBottom = top + aboutMin;
  if (aboutBottom > target) return null;
  // a vitrine inteira cabe na tela: ela termina no papel, nada a esticar
  const lastRow = rows[rows.length - 1];
  if (lastRow === undefined || lastRow <= target) return null;
  // as fileiras que cabem inteiras com o cartão de abertura na altura natural: a última delas encosta no alvo
  let last = aboutBottom;
  for (const bottom of rows) {
    if (bottom > target) break;
    last = bottom;
  }
  const height = Math.floor(aboutMin + (target - last));
  return height === aboutMin ? null : height;
}
