/**
 * Regras puras das telas dos Sistemas: qual guia a rota abre, as vizinhas de uma página (◀ ▶ sem dar a volta), o
 * contador, o cartão de cada página e as linhas da tabela de XP.
 */
import { sentenceCase } from '../store/storeView';
import { SYSTEMS_GUIDES, type SystemsGuide, type SystemsPageBlock } from './systemsContent';

/** O guia da rota (`/sistemas/progressao` ou `/sistemas/progressao/`); o índice e o resto dão `null`. */
export function guideByRoute(path: string): SystemsGuide | null {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return SYSTEMS_GUIDES.find((guide) => guide.route === clean) ?? null;
}

/** As vizinhas da página `id`: na primeira não há anterior, na última não há próxima (não dá a volta). */
export function pageNeighbors(
  guide: SystemsGuide,
  id: string,
): { prev: string | null; next: string | null; index: number; total: number } {
  const total = guide.pages.length;
  const found = guide.pages.findIndex((page) => page.id === id);
  const index = found < 0 ? 0 : found;
  return {
    prev: guide.pages[index - 1]?.id ?? null,
    next: guide.pages[index + 1]?.id ?? null,
    index,
    total,
  };
}

/** `1/12`: a página que se lê (começando em 1) e o total, sem zero à esquerda. */
export function pageCounter(index: number, total: number): string {
  return `${index + 1}/${total}`;
}

/** O cartão de uma página na lista: a placa, o título e o LCD (o 1º fato, ou a placa em caixa de frase). */
export function pageCard(page: SystemsPageBlock): {
  id: string;
  plate: string;
  title: string;
  lcd: { title: string; text: string };
} {
  const fact = page.facts?.[0];
  return {
    id: page.id,
    plate: page.plate,
    title: page.title,
    lcd: {
      title: page.title,
      text: fact ? `${sentenceCase(fact.term)} · ${fact.value}` : sentenceCase(page.plate),
    },
  };
}

/** As linhas da tabela de XP: `Nv. 1 → Nv. 2` e `100 XP`. */
export function xpRows(
  xp: NonNullable<SystemsPageBlock['xp']>,
): { label: string; value: string }[] {
  return xp.map((row) => ({ label: `Nv. ${row.from} → Nv. ${row.to}`, value: `${row.xp} XP` }));
}
