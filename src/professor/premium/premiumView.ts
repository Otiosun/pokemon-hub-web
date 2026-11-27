import { playerStatusLabel } from '../deskLabels';

/** As 7 seções da Central Premium, na ordem de hoje (as placas das abas). */
export const PREMIUM_TABS = [
  { id: 'delivery', label: 'ENTREGAS' },
  { id: 'cases', label: 'PENDÊNCIAS' },
  { id: 'inventory', label: 'ITENS' },
  { id: 'pokemon', label: 'POKéMON' },
  { id: 'catalog', label: 'GAMEPASSES' },
  { id: 'entitlements', label: 'BENEFÍCIOS' },
  { id: 'support', label: 'ATENDIMENTOS' },
] as const;

export type PremiumSection = (typeof PREMIUM_TABS)[number]['id'];

/** A faixa de aviso do topo, por modo (testes isolados ou ao vivo). */
export function premiumModeBanner(local: boolean): string {
  return local
    ? 'Ao vivo: entregas mudam dados reais. Confira destinatário e quantidade. Não aprova pagamentos.'
    : 'Ambiente de testes: os registros só aparecem com o servidor de testes ligado. Nenhum pagamento é confirmado aqui.';
}

/** Quem recebe, como se lê: nome (ou um texto neutro) e a linha `Nível {n} · situação`. Nunca o ID. */
export function recipientLines(
  player: { trainerName: string | null; trainerLevel: number; status: string } | null,
): { name: string; detail: string } {
  if (!player) {
    return {
      name: 'ID informado manualmente',
      detail: 'Confira a identidade antes de qualquer concessão.',
    };
  }
  return {
    name: player.trainerName?.trim() || 'Treinador sem nome',
    detail: `Nível ${player.trainerLevel} · ${playerStatusLabel(player.status)}`,
  };
}

/** O nome de quem recebe para a confirmação e os títulos (sem nome: o texto neutro, nunca o ID). */
export function recipientName(playerName: string | undefined): string {
  const clean = playerName?.trim() ?? '';
  return clean === '' ? 'o jogador escolhido' : clean;
}

const SESSION_LABELS: Record<string, string> = {
  'PROPRIETÁRIO DE STAGING': 'Dono · sessão de testes',
  'TREINADOR DE STAGING': 'Treinador · sessão de testes',
};

/** O rótulo da sessão de testes que o servidor devolve, em texto de gente. */
export function premiumSessionLabel(label: string, access: 'owner' | 'player'): string {
  return (
    SESSION_LABELS[label] ??
    (access === 'owner' ? 'Dono · sessão de testes' : 'Treinador · sessão de testes')
  );
}

const ENTITLEMENTS: Record<string, string> = {
  XP_2X: 'XP em dobro',
  CAPTURE_LUCK_2X: 'Sorte de captura em dobro',
};

/** A chave do benefício vira nome; desconhecida, um nome neutro (nunca a chave crua). */
export function entitlementLabel(key: string): string {
  return ENTITLEMENTS[key] ?? 'Outro benefício';
}

export function entitlementStatusLabel(status: string): string {
  if (status === 'ACTIVE') return 'Liberado pela equipe';
  if (status === 'REVOKED') return 'Revogado pela equipe';
  return 'Outra situação';
}

const MACHINE = /HTTP|\bAPI\b|staging|\bSKU\b|[A-Z]{2,}_[A-Z_]+|[0-9a-f]{8}-[0-9a-f]{4}/i;

/** Frases que vêm prontas dos clients do motor: passam se forem texto de gente; com código, uma frase neutra. */
export function premiumErrorText(message: string, fallback: string): string {
  const clean = message.trim();
  return clean === '' || MACHINE.test(clean) ? fallback : clean;
}

/** `days` dias, com o singular certo. */
export function daysLabel(days: number): string {
  return days === 1 ? '1 dia' : `${days} dias`;
}
