export function nextCursorIndex(
  current: number,
  action: 'up' | 'down' | 'left' | 'right',
  count: number,
  cols: number,
): number {
  if (count <= 0) return -1;
  const width = Math.max(1, Math.floor(cols));
  const at = Math.min(Math.max(Math.floor(current), 0), count - 1);
  switch (action) {
    case 'left':
      return at % width === 0 ? at : at - 1;
    case 'right':
      return at % width === width - 1 || at + 1 >= count ? at : at + 1;
    case 'up':
      return at - width < 0 ? at : at - width;
    case 'down': {
      if (at + width < count) return at + width;
      const inLastRow = Math.floor(at / width) === Math.floor((count - 1) / width);
      return inLastRow ? at : count - 1;
    }
  }
}

/**
 * Colunas que o cursor usa: as que a grade realmente desenha (`grid-template-columns` calculado, sem contar
 * nomes de linha como `[a]`), p.ex. o MENU em 1 coluna no arranjo minúsculo e em 4 no celular deitado.
 * Sem grade calculada, vale o `data-cursor-cols` declarado.
 */
export function effectiveColumns(
  declared: string | undefined,
  computedTracks: string | null,
): number {
  const cols = Number(declared);
  const base = Number.isFinite(cols) && cols >= 1 ? Math.floor(cols) : 1;
  if (!computedTracks || computedTracks === 'none') return base;
  const tracks = computedTracks
    .replace(/\[[^\]]*\]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return tracks >= 1 ? tracks : base;
}

/**
 * Itens com `data-cursor-adjust` consomem setas como valor: sem valor ou "x", só ◀▶ (MenuOptions);
 * "xy", também ▲▼ (o cursor não se move); "x+up", ◀▶ e só ▲ (o ▼ anda o cursor: palco da ficha). Devolve 'synthetic' (vira tecla no item) ou 'move' (anda o cursor).
 */
export function adjustAxisFor(
  el: { getAttribute(n: string): string | null },
  action: 'up' | 'down' | 'left' | 'right',
): 'synthetic' | 'move' {
  const value = el.getAttribute('data-cursor-adjust');
  if (value === null) return 'move';
  if (action === 'left' || action === 'right') return 'synthetic';
  if (value === 'xy') return 'synthetic';
  return value === 'x+up' && action === 'up' ? 'synthetic' : 'move';
}

/**
 * Item fora do cursor: só o `disabled` nativo. Um item com `aria-disabled="true"` continua navegável (a ordem
 * de uma linha não muda quando ele bloqueia) e a própria tela recusa a ação no clique.
 */
export function isCursorDisabled(el: { disabled?: boolean }): boolean {
  return el.disabled === true;
}

/** A fileira visual de cada item (na ordem do documento), pelo alto da caixa: uma fileira nova a mais de 4px abaixo. */
export function visualRows(tops: readonly number[]): number[] {
  let row = -1;
  let rowTop = Number.NEGATIVE_INFINITY;
  return tops.map((top) => {
    if (top > rowTop + 4) {
      row += 1;
      rowTop = top;
    }
    return row;
  });
}

/**
 * Lista em ordem de leitura (`data-cursor-cols="reading"`, r4b): a grade tem itens de larguras diferentes (o PERFIL
 * do pc, 12 trilhas), então ▲▼ andam um item na ordem do documento — toda linha é alcançada só com ▲▼ — e ◀▶ andam
 * só dentro da mesma fileira visual. Na ponta, devolve o próprio item (a casca passa à lista vizinha).
 */
export function readingStep(
  current: number,
  action: 'up' | 'down' | 'left' | 'right',
  rows: readonly number[],
): number {
  const count = rows.length;
  if (count <= 0) return -1;
  const at = Math.min(Math.max(Math.floor(current), 0), count - 1);
  const step = action === 'up' || action === 'left' ? -1 : 1;
  const to = at + step;
  if (to < 0 || to >= count) return at;
  if ((action === 'left' || action === 'right') && rows[to] !== rows[at]) return at;
  return to;
}
