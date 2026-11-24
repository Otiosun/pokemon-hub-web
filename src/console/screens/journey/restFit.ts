import { type RefObject, useLayoutEffect } from 'react';

type Box = { top: number; bottom: number };

/** O maior empurrão que vale a pena: mais que isso deixaria um vão de papel grande no pé da primeira tela. */
export const REST_MAX = 48;

/**
 * r5 E4: a primeira tela (estado de abertura) termina em item inteiro ou papel. Se um item da coluna fica fatiado
 * pela borda de baixo (`fold`), ele desce até logo abaixo dela, e o que falta é repartido pelos vãos acima dele
 * (`gap` a mais em cada um dos `index` vãos). Tudo em px a partir do alto da tela, rolagem 0. Nada muda quando:
 * nada está fatiado; os itens não estão em coluna (a grade do pc); o fatiado é o primeiro ou mais alto que a vista;
 * ou o empurrão passaria de 48px.
 */
export function restFit(input: {
  fold: number;
  items: readonly Box[];
  max?: number;
}): { index: number; gap: number } | null {
  const { fold, items } = input;
  for (let i = 1; i < items.length; i++) {
    const prev = items[i - 1];
    const item = items[i];
    if (prev && item && item.top < prev.bottom) return null;
  }
  const index = items.findIndex((item) => item.top < fold && item.bottom > fold + 1);
  const item = items[index];
  if (index < 1 || !item) return null;
  if (item.bottom - item.top > fold) return null;
  const shift = Math.ceil(fold - item.top) + 2;
  if (shift > (input.max ?? REST_MAX)) return null;
  return { index, gap: Math.ceil(shift / index) };
}

/**
 * Aplica o `restFit` à coluna `ref` (os filhos dela são os itens): os filhos 1…index ganham `[data-rest-fit]`, que
 * soma `--rest-gap` à margem de cima (journey-screen.css). Medido antes de pintar, na abertura e, com a tela no alto,
 * quando a tela ou um item mudam de tamanho (e quando as fontes chegam); a rolagem livre não é tocada. `foldOf` diz onde a primeira tela acaba
 * (a borda da tela, ou a máscara do pé preso do PERFIL), em px a partir do alto da tela.
 */
export function useRestFit(
  ref: RefObject<HTMLElement | null>,
  foldOf: (screen: HTMLElement) => number,
): void {
  const fold = foldOf;
  useLayoutEffect(() => {
    const box = ref.current;
    const screen = box?.closest<HTMLElement>('#console-screen');
    if (!box || !screen) return;
    let opened = false;
    // uma mudança vista com a tela rolada espera a tela voltar ao alto
    let pending = false;
    const refit = () => {
      // depois da abertura, só com a tela no alto (o estado parado): rolada, nada acima da vista se mexe
      if (opened && screen.scrollTop > 0) {
        pending = true;
        return;
      }
      opened = true;
      pending = false;
      const children = Array.from(box.children) as HTMLElement[];
      for (const child of children) child.removeAttribute('data-rest-fit');
      box.style.removeProperty('--rest-gap');
      const items = children.filter((el) => el.getClientRects().length > 0);
      const origin = screen.getBoundingClientRect().top + screen.clientTop - screen.scrollTop;
      const boxes = items.map((el) => {
        const rect = el.getBoundingClientRect();
        return { top: rect.top - origin, bottom: rect.bottom - origin };
      });
      const result = restFit({ fold: fold(screen), items: boxes });
      if (!result) return;
      box.style.setProperty('--rest-gap', `${result.gap}px`);
      for (const el of items.slice(1, result.index + 1)) el.setAttribute('data-rest-fit', '');
    };
    refit();
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) refit();
    });
    const onScroll = () => {
      if (pending && screen.scrollTop <= 0) refit();
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refit) : null;
    observer?.observe(screen);
    // um item que muda de altura (o erro de IDADE escrito no cartão) refaz a conta
    for (const child of Array.from(box.children)) observer?.observe(child);
    return () => {
      live = false;
      screen.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, [ref, fold]);
}
