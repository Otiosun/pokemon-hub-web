/**
 * Regras puras das telas dos Sistemas: qual guia a rota abre, as vizinhas de uma página (◀ ▶ sem dar a volta), o
 * contador, o cartão de cada página e as linhas da tabela de XP.
 */
import { readingTitle } from '../../textCase';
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

/**
 * O cartão de uma página na lista: a placa, o título (em caixa de frase, siglas e nomes ficam) e o LCD (o 1º fato;
 * sem fato, a posição — "Página 7 de 8" — quando se sabe, senão a placa em caixa de frase). A placa repetida no LCD
 * era só eco ("XP" embaixo de "Progressão de XP", portão r2 da etapa 6, B5).
 */
export function pageCard(
  page: SystemsPageBlock,
  position?: { index: number; total: number },
): {
  id: string;
  plate: string;
  title: string;
  lcd: { title: string; text: string };
} {
  const fact = page.facts?.[0];
  return {
    id: page.id,
    plate: page.plate,
    title: readingTitle(page.title),
    lcd: {
      title: readingTitle(page.title),
      text: fact
        ? `${readingTitle(fact.term)} · ${fact.value}`
        : position
          ? pageStatus(position.index, position.total)
          : readingTitle(page.plate),
    },
  };
}

/** As linhas da tabela de XP: `Nv. 1 → Nv. 2` e `100 XP`. */
export function xpRows(
  xp: NonNullable<SystemsPageBlock['xp']>,
): { label: string; value: string }[] {
  return xp.map((row) => ({ label: `Nv. ${row.from} → Nv. ${row.to}`, value: `${row.xp} XP` }));
}

/** O que a região de status diz ao virar: só a página (o foco no cabeçalho já lê o título). */
export function pageStatus(index: number, total: number): string {
  return `Página ${index + 1} de ${total}`;
}

/**
 * A barra de título da página aberta. Na tela larga (pc, deitado) a barra de virar já mostra o contador à vista: a
 * barra fica só com o guia (um contador por tela, portão r2 da etapa 6, B5). Na estreita (celular em pé) a barra de
 * virar fica abaixo da dobra e a barra de título só tem ~11 letras ao lado do relógio: fica a página ("PÁG. 3/12").
 */
export function guideBarTitle(guide: SystemsGuide, counter: string, wide: boolean): string {
  return wide ? guide.title : `PÁG. ${counter}`;
}

/**
 * O h1 escondido da página aberta: o guia e a página pelo nome, em qualquer largura (M2). O número da página fica só
 * com o status ("Página 3 de 12"): ao virar, o leitor de tela não o ouve duas vezes (C47).
 */
export function guideHeading(guide: SystemsGuide, page: SystemsPageBlock): string {
  return `${readingTitle(guide.title)}: ${readingTitle(page.title)}`;
}

/** As páginas que abrem uma seção da lista (a abertura do guia e a abertura das profissões premium). */
const SECTION_LEADS = new Set(['abertura', 'premium']);

/**
 * A lista de um guia em seções: a abertura vira o cabeçalho da seção (um cartão largo, não um item da grade) e as
 * páginas seguintes, a grade. Nenhuma página some nem muda de ordem.
 */
export function guideSections(
  guide: SystemsGuide,
): { lead: SystemsPageBlock; pages: SystemsPageBlock[] }[] {
  const sections: { lead: SystemsPageBlock; pages: SystemsPageBlock[] }[] = [];
  for (const [index, page] of guide.pages.entries()) {
    const current = sections.at(-1);
    if (index === 0 || SECTION_LEADS.has(page.id) || !current)
      sections.push({ lead: page, pages: [] });
    else current.pages.push(page);
  }
  return sections;
}

export type SystemsIcon = 'movimentos' | 'tecnica' | 'vinculo' | 'especial' | 'tabela' | 'doc';

const PAGE_ICONS: Readonly<Record<string, SystemsIcon>> = {
  movimentos: 'movimentos',
  tecnica: 'tecnica',
  vinculo: 'vinculo',
  especial: 'especial',
  tabela: 'tabela',
};

/** O ícone de pixel de uma página sem arte (cada tipo de treino tem o seu); a folha só quando não há outro. */
export function pageIcon(page: SystemsPageBlock): SystemsIcon {
  return PAGE_ICONS[page.id] ?? 'doc';
}
