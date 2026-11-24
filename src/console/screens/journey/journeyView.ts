import type { PlayerPortalBrowserSessionState } from '../../../player-api/playerPortalBrowserSession';
import type {
  PlayerPortalBattle,
  PlayerPortalBattleCombatant,
  PlayerPortalLocation,
  TrainerProfession,
} from '../../../player-api/playerPortalClient';
import type { TrainerCardMissingField } from '../../../features/journey/trainerCardEmissionState';

/** As páginas da licença (Decisão 4): "CARD" e não "CARTÃO" (placa sem acento). */
export type JourneyTab = 'CARD' | 'SOBRE' | 'REGISTRO';

/** SOBRE só existe com dados pessoais (como o bloco recolhível "Sobre o treinador" de antes). */
export function journeyTabs(hasPersonal: boolean): readonly JourneyTab[] {
  return hasPersonal ? ['CARD', 'SOBRE', 'REGISTRO'] : ['CARD', 'REGISTRO'];
}

const PROFESSION_LABELS: Record<TrainerProfession, string> = {
  CRIADOR: 'Criador',
  PESQUISADOR: 'Pesquisador',
  EXPLORADOR: 'Explorador',
  RANGER: 'Ranger',
  PESCADOR: 'Pescador',
  ARTESAO: 'Artesão',
  COORDENADOR: 'Coordenador',
  FOTOGRAFO: 'Fotógrafo',
  CAMPEAO: 'Campeão',
  COLECIONADOR_TCG: 'Colecionador — TCG',
};

export function professionLabel(value: TrainerProfession | null | undefined): string | null {
  return value ? PROFESSION_LABELS[value] : null;
}

export function displayValue(value: string | number | null, fallback: string): string {
  if (value === null || value === '') return fallback;
  return String(value);
}

export function locationLabel(location: PlayerPortalLocation): string {
  return location.areaDisplayName === location.regionDisplayName
    ? location.areaDisplayName
    : `${location.areaDisplayName} · ${location.regionDisplayName}`;
}

export function hasPokedexRecord(seen: string, caught: string): boolean {
  try {
    return BigInt(seen) > 0n || BigInt(caught) > 0n;
  } catch {
    return false;
  }
}

const MISSING_LABELS: Record<TrainerCardMissingField, string> = {
  name: 'nome',
  title: 'título',
  feat: 'Feat',
  partner: 'parceiro',
  idNo: 'ID',
  photo: 'foto',
};

export function missingTrainerCardLabel(field: TrainerCardMissingField): string {
  return MISSING_LABELS[field];
}

type SessionStatus = PlayerPortalBrowserSessionState['status'];

/** Os rótulos e subtítulos de estado de antes (sessionPresentation): sem sessão, o subtítulo vira recado da faixa. */
const SESSION_STRIP: Record<Exclude<SessionStatus, 'authenticated'>, { label: string; value: string; message: string }> = {
  loading: { label: 'STATUS', value: 'CONECTANDO', message: 'Conectando registro...' },
  unauthenticated: {
    label: 'ACESSO',
    value: 'NÃO CONECTADO',
    message: 'Abra seu link do Beyond enviado pelo Rotom',
  },
  invalid_ticket: {
    label: 'ACESSO',
    value: 'LINK INVÁLIDO',
    message: 'Este link expirou ou já foi utilizado',
  },
  ineligible: {
    label: 'ACESSO',
    value: 'INDISPONÍVEL',
    message: 'Seu registro ainda não pode acessar o Beyond',
  },
  unavailable: {
    label: 'STATUS',
    value: 'INDISPONÍVEL',
    message: 'O Beyond não conseguiu carregar seu registro agora',
  },
};

/**
 * A faixa da Jornada (Decisão 9): autenticado, NV/{nível} sem recado; sem sessão, o recado é o rótulo e o subtítulo de
 * estado de antes (`LINK INVÁLIDO · Este link expirou…`), que vão à faixa e ao leitor de tela.
 */
export function journeyStrip(
  session: SessionStatus,
  level: number | null,
): { label: string; value: string; message: string | null } {
  if (session === 'authenticated') return { label: 'NV', value: level === null ? '--' : String(level), message: null };
  // a faixa com recado troca os contadores pelo recado: o rótulo de estado de antes (LINK INVÁLIDO…) vai junto
  const state = SESSION_STRIP[session];
  return { ...state, message: `${state.value} · ${state.message}` };
}

/**
 * O recado da Jornada: o erro vence; depois o estado da sessão (sem sessão nada o esconde); por último o aviso
 * "Perfil salvo." (Decisão 10) — na faixa só enquanto é novo (`noticeFresh`), na região do leitor de tela até a
 * próxima ação. Na edição, o aviso não aparece.
 */
export function journeyMessages(input: {
  error: string | null;
  session: string | null;
  notice: string | null;
  noticeFresh: boolean;
  editing: boolean;
}): { strip: string; status: string } {
  const base = input.error ?? input.session;
  if (base) return { strip: base, status: base };
  const notice = input.editing ? null : input.notice;
  return { strip: notice && input.noticeFresh ? notice : '', status: notice ?? '' };
}

export type JourneyAction = {
  id: 'card' | 'edit' | 'bag' | 'benefits' | 'moves' | 'battle';
  plate: string;
  detail: string;
  href?: string;
  parent?: '/jornada';
  attention?: boolean;
};

/**
 * A coluna de ações da Jornada, na ordem: golpe pendente (atenção), batalha ativa, Trainer Card (só com o
 * `publicVerificationId`), editar perfil (só com permissão), Bolsa e Benefícios. Sem sessão, só Bolsa e Benefícios
 * (as telas deles dizem o próprio estado).
 */
export function journeyActions(input: {
  cardLabel: string | null;
  isZhoulia: boolean;
  canEditProfile: boolean;
  pending: { count: number; pokemon: string; move: string; instanceId: string; blocked: boolean } | null;
  battle: { turn: number; type: PlayerPortalBattle['battleType'] } | null;
}): JourneyAction[] {
  const actions: JourneyAction[] = [];
  const { pending, battle } = input;
  if (pending && pending.count > 0) {
    const count = `${pending.count} ${pending.count === 1 ? 'decisão' : 'decisões'} de golpe`;
    actions.push({
      id: 'moves',
      plate: 'FALTA DECIDIR',
      detail: pending.blocked
        ? `${count} · Finalize a batalha ativa para alterar o moveset`
        : `${count} · ${pending.pokemon} quer aprender ${pending.move}`,
      href: `/pokemon/${pending.instanceId}?focus=moves`,
      parent: '/jornada',
      attention: true,
    });
  }
  if (battle) {
    actions.push({
      id: 'battle',
      plate: 'BATALHA ATIVA',
      detail: `Turno ${battle.turn} · ${battleTypeLabel(battle.type)}`,
    });
  }
  if (input.cardLabel) {
    actions.push({
      id: 'card',
      plate: input.cardLabel,
      detail: input.isZhoulia ? 'Gerar a versão oficial em PNG' : 'Abrir a versão oficial para compartilhar',
    });
  }
  if (input.canEditProfile) {
    actions.push({ id: 'edit', plate: 'EDITAR PERFIL', detail: 'Título, cor, foto e dados pessoais' });
  }
  actions.push({
    id: 'bag',
    plate: 'BOLSA',
    detail: 'Consultar itens e quantidades do registro oficial',
    href: '/jornada/inventario',
  });
  actions.push({
    id: 'benefits',
    plate: 'MEUS BENEFÍCIOS',
    detail: 'Consulte suas vantagens ativas e seu histórico',
    href: '/jornada/beneficios',
    parent: '/jornada',
  });
  return actions;
}

/** Ícone local (pokesprite em /assets/console/icons) de cada ação. */
export function journeyActionIcon(id: JourneyAction['id']): string {
  const icons: Record<JourneyAction['id'], string> = {
    moves: 'evo-item-thunder-stone',
    battle: 'ball-poke',
    card: 'key-item-rotom-catalog',
    edit: 'key-item-devon-scope',
    bag: 'medicine-potion',
    benefits: 'hold-item-lucky-egg',
  };
  return `/assets/console/icons/${icons[id]}.png`;
}

/** Um lado da batalha: nome, a linha de antes (Nv · PS · condições) e o PS para a barra. */
export function battleSide(c: PlayerPortalBattleCombatant | undefined): {
  name: string;
  line: string;
  hp: { current: number; max: number } | null;
} {
  if (!c) return { name: '—', line: 'Sem combatente ativo', hp: null };
  const conditions = c.conditions.length > 0 ? c.conditions.join(' · ') : 'OK';
  return {
    name: c.displayName ?? '—',
    line: `Nv. ${c.level} · PS ${c.currentHp}/${c.maxHp} · ${conditions}`,
    hp: { current: c.currentHp, max: c.maxHp },
  };
}

const BATTLE_TYPES: Record<PlayerPortalBattle['battleType'], string> = {
  WILD: 'SELVAGEM',
  NPC: 'TREINADOR',
  PVP: 'JOGADOR',
};

export function battleTypeLabel(t: PlayerPortalBattle['battleType']): string {
  return BATTLE_TYPES[t] ?? String(t);
}

const BATTLE_STATUSES: Record<PlayerPortalBattle['status'], string> = {
  CREATED: 'CRIADA',
  ACTIVE: 'EM ANDAMENTO',
  RESOLVING_TURN: 'RESOLVENDO TURNO',
  WON: 'VITÓRIA',
  LOST: 'DERROTA',
  FLED: 'FUGA',
  DRAW: 'EMPATE',
  CANCELLED: 'CANCELADA',
};

export function battleStatusLabel(s: PlayerPortalBattle['status']): string {
  return BATTLE_STATUSES[s] ?? String(s).replaceAll('_', ' ');
}
