import {
  benefitDisplayState,
  benefitPresentation,
  type PlayerBenefit,
  remainingTimeLabel,
} from '../../../player-api/playerPortalBenefitsClient';

/** Um benefício como a tela BENEF mostra (estado já resolvido pelo relógio, datas já escritas). */
export type BenefitRow = {
  key: string;
  name: string;
  description: string;
  state: 'active' | 'expired' | 'revoked';
  statusLabel: 'ATIVO' | 'EXPIRADO' | 'REVOGADO';
  modelLabel: 'Vantagem permanente' | 'Vantagem temporária';
  registered: string;
  validity: string;
  remaining: string;
  /** A arte grande do detalhe (Champion Store ou o Lucky Egg). */
  art: string;
  /** A miniatura leve da linha (G21): 88 × 88 webp, ou o Lucky Egg de pixel. */
  thumb: string;
};

/** Data curta pt-BR (d mmm aaaa, sem zero à esquerda); a inválida vira travessão. */
export function benefitDate(iso: string): string {
  const date = new Date(iso);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';
}

/** A validade escrita como antes: permanente, prazo não informado ou "Até {data}". */
export function benefitValidity(benefit: PlayerBenefit): string {
  if (benefit.grantModel === 'PERMANENT') return 'Sem prazo de expiração';
  return benefit.expiresAt === null
    ? 'Prazo não informado'
    : `Até ${benefitDate(benefit.expiresAt)}`;
}

/** Arte do próprio site (Decisão 3): a da Champion Store para XP e Sorte, o Lucky Egg de pixel para o resto. */
export function benefitArt(kind: 'xp' | 'luck' | 'other'): string {
  if (kind === 'xp') return '/champion-store/double-xp.jpg';
  if (kind === 'luck') return '/champion-store/blessing-luck.jpg';
  return '/assets/console/icons/hold-item-lucky-egg.png';
}

/** A miniatura da linha (G21): 88 × 88 webp gerada das artes originais (a linha mostra 38px; a arte inteira pesa
 * 35–60 KB e fica para o detalhe, com loading lazy). */
export function benefitThumb(kind: 'xp' | 'luck' | 'other'): string {
  if (kind === 'xp') return '/champion-store/thumbs/double-xp-88.webp';
  if (kind === 'luck') return '/champion-store/thumbs/blessing-luck-88.webp';
  return '/assets/console/icons/hold-item-lucky-egg.png';
}

/**
 * O que o Rotom diz no detalhe (G8): ativo, o que a vantagem faz; expirado, que terminou (e o que fazia); revogado,
 * texto próprio — a descrição do client ("vinculada oficialmente à sua conta") contradiria o estado.
 */
export function benefitLines(row: BenefitRow): string[] {
  if (row.state === 'revoked') return ['Essa vantagem foi retirada.'];
  if (row.state === 'expired') return ['Essa vantagem já terminou.', row.description];
  return [row.description];
}

/** Os fatos do detalhe: o tempo restante só faz sentido para quem não foi retirado (o revogado diz a situação). */
export function benefitFacts(row: BenefitRow): { term: string; value: string }[] {
  return [
    { term: 'Registrado em', value: row.registered },
    { term: 'Validade', value: row.validity },
    row.state === 'revoked'
      ? { term: 'Situação', value: 'Retirada' }
      : { term: 'Tempo restante', value: row.remaining },
  ];
}

const ORDER = { active: 0, expired: 1, revoked: 2 } as const;
const STATUS = { active: 'ATIVO', expired: 'EXPIRADO', revoked: 'REVOGADO' } as const;

/** As linhas na ordem de hoje: ativo → expirado → revogado, depois a chave em pt-BR (sem mexer na lista recebida). */
export function benefitRows(benefits: readonly PlayerBenefit[], now: number): BenefitRow[] {
  return benefits
    .map((benefit) => {
      const state = benefitDisplayState(benefit, now);
      const presentation = benefitPresentation(benefit.entitlementKey);
      const row: BenefitRow = {
        key: benefit.entitlementKey,
        name: presentation.name,
        description: presentation.description,
        state,
        statusLabel: STATUS[state],
        modelLabel:
          benefit.grantModel === 'PERMANENT' ? 'Vantagem permanente' : 'Vantagem temporária',
        registered: benefitDate(benefit.startsAt),
        validity: benefitValidity(benefit),
        remaining: remainingTimeLabel(benefit, now),
        art: benefitArt(presentation.kind),
        thumb: benefitThumb(presentation.kind),
      };
      return row;
    })
    .sort(
      (left, right) =>
        ORDER[left.state] - ORDER[right.state] || left.key.localeCompare(right.key, 'pt-BR'),
    );
}

/** ATIVOS e REGISTRADOS da faixa e dos minis, sem zero à esquerda (a regra dos números da etapa, r3 arte 4). */
export function benefitCounts(rows: readonly BenefitRow[]): { active: string; total: string } {
  const active = rows.filter((row) => row.state === 'active').length;
  return { active: String(active), total: String(rows.length) };
}

/** O que o leitor de tela ouve: muda só quando um estado muda, nunca com o tempo restante. */
export function benefitsAnnouncement(rows: readonly BenefitRow[]): string {
  const active = rows.filter((row) => row.state === 'active').length;
  return `${active} ${active === 1 ? 'ativo' : 'ativos'} de ${rows.length}`;
}

/** Tela de estado dos Benefícios: placa, marca e as frases de hoje (ditas pelo Rotom). */
export function benefitsStatePlate(
  status: 'loading' | 'unauthenticated' | 'unavailable' | 'empty',
): {
  plate: string;
  mark: 'ball' | 'question';
  lines: string[];
} {
  switch (status) {
    case 'loading':
      return {
        plate: 'CONSULTANDO',
        mark: 'ball',
        lines: ['Consultando seu registro…', 'Verificando as vantagens da sua conta.'],
      };
    case 'unauthenticated':
      return {
        plate: 'SEM SESSÃO',
        mark: 'question',
        lines: [
          'Sua sessão expirou.',
          'Abra novamente o Hub pelo comando /hub no WhatsApp para consultar seus benefícios.',
        ],
      };
    case 'unavailable':
      return {
        plate: 'SEM CONEXÃO',
        mark: 'question',
        lines: [
          'Não foi possível confirmar seus benefícios.',
          'O servidor está indisponível ou ainda não oferece essa consulta. Nenhuma vantagem foi marcada como ausente.',
        ],
      };
    default:
      return {
        plate: 'NADA AINDA',
        mark: 'ball',
        lines: [
          'Nenhuma vantagem registrada por enquanto.',
          'Quando uma concessão oficial for confirmada, ela aparecerá aqui. Itens e Pokémon entregues são consultados nas suas respectivas coleções.',
        ],
      };
  }
}
