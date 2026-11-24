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

/** Papel vazio mínimo, acima da dobra, para o aviso "▼ FICHA" caber sem encostar no cartão nem nas ações. */
const FACTS_HINT_ROOM = 44;
/** A etiqueta LICENÇA OFICIAL nasce 12px abaixo da sombra do que vem antes dela (o cartão ou as ações). */
const TAG_GAP = 12;

/**
 * Onde a ficha em texto começa no celular em pé (r3, code-r3 M1): medida na moldura, não por limites de altura.
 * Tudo em px a partir do alto do conteúdo da moldura (rolagem 0), com a ficha no lugar natural (sem empurrão).
 * - Se a ficha (com a sombra) termina ≥ 4px acima da dobra, ela fica onde está.
 * - Senão ela começa na tela seguinte: a etiqueta 4px abaixo da dobra, e a primeira tela termina limpa no cartão.
 * - Com papel vazio bastante entre o cartão e a dobra, o aviso "▼ FICHA" esmaecido mora no pé desse vazio.
 */
export function factsPlacement(input: { clientHeight: number; tagTop: number; factsEnd: number }): {
  push: number;
  hint: boolean;
} {
  if (input.factsEnd <= input.clientHeight - 4) return { push: 0, hint: false };
  const push = Math.max(0, Math.ceil(input.clientHeight + 4 - input.tagTop));
  const room = input.clientHeight - (input.tagTop - TAG_GAP);
  return { push, hint: room >= FACTS_HINT_ROOM };
}
