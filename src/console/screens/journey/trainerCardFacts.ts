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
