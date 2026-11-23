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
