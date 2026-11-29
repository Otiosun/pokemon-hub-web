/** O que o LCD preto lê de um item do cursor. */
export type LcdSource = {
  dataset: { lcd?: string; lcdTitle?: string };
  getAttribute(name: string): string | null;
  textContent: string | null;
};

/**
 * Texto do LCD para o item com o cursor, lido na hora (C1): `data-lcd` (texto), senão o `aria-label`, senão o
 * texto visível; `data-lcd-title` dá o título (sem ele, a casca usa o título da barra). A casca guarda o ELEMENTO
 * com foco e chama esta função a cada renderização (e quando os atributos dele mudam), nunca uma cópia do texto.
 */
export function readItemLcd(el: LcdSource): { title?: string; text: string } {
  const raw = el.dataset.lcd ?? el.getAttribute('aria-label') ?? el.textContent?.replace(/\s+/g, ' ') ?? '';
  const text = raw.trim().slice(0, 90);
  const title = el.dataset.lcdTitle;
  return title ? { title, text } : { text };
}
