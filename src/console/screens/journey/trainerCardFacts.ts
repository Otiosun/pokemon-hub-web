import type { JourneyProfilePreview } from '../../../features/journey/journeyProfilePreview';

/** A ficha em texto do Trainer Card (G5): no celular em pé ela fica embaixo do cartão, em DotGothic ≥ 15. */
export function trainerCardFacts(
  profile: Pick<
    JourneyProfilePreview,
    'trainerName' | 'trainerId' | 'originRegion' | 'currentLocation' | 'badges'
  >,
): { term: string; value: string }[] {
  const earned = profile.badges.filter((badge) => badge.earned).length;
  return [
    { term: 'Nome', value: profile.trainerName },
    { term: 'ID', value: profile.trainerId ?? '—' },
    { term: 'Região', value: profile.originRegion ?? 'Não disponível' },
    { term: 'Local', value: profile.currentLocation ?? 'Não disponível' },
    ...(profile.badges.length > 0
      ? [{ term: 'Insígnias', value: `${earned}/${profile.badges.length}` }]
      : []),
  ];
}

/**
 * r5 E1: o item que segura a vista da moldura — o primeiro cuja base ainda passa do alto da vista (tudo em px a partir
 * do alto do conteúdo, rolagem 0). -1 sem nenhum.
 */
export function frameAnchor(
  items: readonly { top: number; bottom: number }[],
  scrollTop: number,
): number {
  return items.findIndex((item) => item.bottom > scrollTop);
}

/**
 * r5 E1: o que entrou acima da vista (as ações do Zhoulia chegando com a moldura rolada) soma à rolagem: a âncora fica
 * onde estava na tela (no Safari não há `overflow-anchor`). No alto não muda nada.
 */
export function anchoredScrollTop(input: { scrollTop: number; was: number; now: number }): number {
  if (input.scrollTop <= 0) return input.scrollTop;
  return Math.max(0, input.scrollTop + (input.now - input.was));
}

/**
 * r4 D10: Tab a partir de um item fora da lista do Tab (a ficha em texto): segue a ordem do documento. `before` é
 * quantos itens do Tab vêm antes dele. Devolve o índice do próximo item (dando a volta), ou null sem itens.
 */
export function tabFromOutside(input: {
  count: number;
  before: number;
  shift: boolean;
}): number | null {
  if (input.count < 1) return null;
  if (input.shift) return input.before > 0 ? input.before - 1 : input.count - 1;
  return input.before < input.count ? input.before : 0;
}
