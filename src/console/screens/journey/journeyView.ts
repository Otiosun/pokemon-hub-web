import type { TrainerCardMissingField } from '../../../features/journey/trainerCardEmissionState';
import type { PlayerPortalBrowserSessionState } from '../../../player-api/playerPortalBrowserSession';
import type {
  PlayerPortalBattle,
  PlayerPortalBattleCombatant,
  PlayerPortalLocation,
  TrainerProfession,
} from '../../../player-api/playerPortalClient';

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

/**
 * Os rótulos e subtítulos de estado de antes (sessionPresentation): sem sessão, o rótulo vai à faixa com um recado
 * curto (cabe em 2 linhas a 320px, G1) e a frase inteira de antes vai ao leitor de tela.
 */
const SESSION_STRIP: Record<
  Exclude<SessionStatus, 'authenticated'>,
  { value: string; short: string; message: string }
> = {
  loading: {
    value: 'CONECTANDO',
    short: 'Conectando registro...',
    message: 'Conectando registro...',
  },
  unauthenticated: {
    value: 'NÃO CONECTADO',
    short: 'Abra o link do Rotom',
    message: 'Abra seu link do Beyond enviado pelo Rotom',
  },
  invalid_ticket: {
    value: 'LINK INVÁLIDO',
    short: 'Link vencido ou já usado',
    message: 'Este link expirou ou já foi utilizado',
  },
  ineligible: {
    value: 'INDISPONÍVEL',
    short: 'Registro ainda sem acesso',
    message: 'Seu registro ainda não pode acessar o Beyond',
  },
  unavailable: {
    value: 'INDISPONÍVEL',
    short: 'Registro fora do ar',
    message: 'O Beyond não conseguiu carregar seu registro agora',
  },
};

export type JourneyCounter = { label: string; value: string };

/**
 * A faixa da Jornada (G1): autenticado, uma linha fina de contadores na largura toda (NV · INSÍGNIAS x/8 · ESPÉCIES;
 * o que não se sabe não aparece); sem sessão, o recado curto na faixa — a placa (PlateText) e a frase curta
 * (DotGothic) separadas (R2) — e a frase inteira de antes no leitor de tela.
 */
export function journeyStrip(
  session: SessionStatus,
  counts: {
    level: number | null;
    badges: { earned: number; total: number } | null;
    species: number | null;
  },
): {
  counters: JourneyCounter[];
  message: { plate: string; short: string } | null;
  status: string | null;
} {
  if (session === 'authenticated') {
    const counters: JourneyCounter[] = [
      { label: 'NV', value: counts.level === null ? '--' : String(counts.level) },
    ];
    if (counts.badges && counts.badges.total > 0)
      counters.push({
        label: 'INSÍGNIAS',
        value: `${counts.badges.earned}/${counts.badges.total}`,
      });
    if (counts.species !== null)
      counters.push({ label: 'ESPÉCIES', value: String(counts.species) });
    return { counters, message: null, status: null };
  }
  const state = SESSION_STRIP[session];
  return {
    counters: [],
    message: { plate: state.value, short: state.short },
    status: `${state.value} · ${state.message}`,
  };
}

/**
 * O recado da Jornada: o erro vence; depois o estado da sessão (sem sessão nada o esconde; curto na faixa, inteiro no
 * leitor de tela); por último o aviso "Perfil salvo." (Decisão 10) — na faixa só enquanto é novo (`noticeFresh`), na
 * região do leitor de tela até a próxima ação. Na edição, o aviso não aparece.
 */
export function journeyMessages(input: {
  error: string | null;
  session: { plate: string; short: string; status: string } | null;
  notice: string | null;
  noticeFresh: boolean;
  editing: boolean;
}): { strip: string; plate: string | null; status: string } {
  if (input.error) return { strip: input.error, plate: null, status: input.error };
  if (input.session)
    return { strip: input.session.short, plate: input.session.plate, status: input.session.status };
  const notice = input.editing ? null : input.notice;
  return { strip: notice && input.noticeFresh ? notice : '', plate: null, status: notice ?? '' };
}

export type JourneyAction = {
  id: 'card' | 'edit' | 'bag' | 'benefits' | 'moves' | 'battle';
  plate: string;
  detail: string;
  /** O resumo curto da linha-resumo do celular (golpes pendentes, turno da batalha). */
  short?: string;
  /** O golpe pendente está travado pela batalha ativa. */
  blocked?: boolean;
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
  pending: {
    count: number;
    pokemon: string;
    move: string;
    instanceId: string;
    blocked: boolean;
  } | null;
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
      short: `${pending.count} ${pending.count === 1 ? 'golpe' : 'golpes'}`,
      blocked: pending.blocked,
    });
  }
  if (battle) {
    actions.push({
      id: 'battle',
      plate: 'BATALHA ATIVA',
      detail: `Turno ${battle.turn} · ${battleTypeLabel(battle.type)}`,
      short: `Turno ${battle.turn}`,
    });
  }
  if (input.cardLabel) {
    actions.push({
      id: 'card',
      plate: input.cardLabel,
      detail: input.isZhoulia
        ? 'Gerar a versão oficial em PNG'
        : 'Abrir a versão oficial para compartilhar',
    });
  }
  if (input.canEditProfile) {
    actions.push({
      id: 'edit',
      plate: 'EDITAR PERFIL',
      detail: 'Título, cor, foto e dados pessoais',
    });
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

/**
 * A linha-resumo do celular (G2): o que pede atenção logo abaixo da faixa — o golpe pendente; travado pela batalha
 * (ou sem golpe), a batalha ativa. Nada pedindo atenção: sem linha.
 */
export function journeySummary(
  actions: readonly JourneyAction[],
): { id: 'moves' | 'battle'; plate: string; text: string } | null {
  const moves = actions.find((action) => action.id === 'moves');
  const battle = actions.find((action) => action.id === 'battle');
  const pick = moves && !(moves.blocked && battle) ? moves : battle;
  if (!pick || (pick.id !== 'moves' && pick.id !== 'battle')) return null;
  return { id: pick.id, plate: pick.plate, text: pick.short ?? '' };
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

/**
 * Cursor de entrada da Jornada: sem memória, ele começa na aba (nada pedia atenção ainda). Se a ação com atenção
 * (FALTA DECIDIR, BATALHA ATIVA) chega depois — os dados do portal respondem mais tarde — e ninguém mexeu o cursor
 * (ele continua onde a tela o pôs), ele vai para ela. Devolve o novo alvo, ou null para deixar como está.
 */
/**
 * A espera do cursor de entrada acabou? Quando as escolhas de golpe e a batalha já responderam (o que for: com dados,
 * sem sessão, fora do ar) e nada pede atenção, a entrada não espera mais — uma batalha que chega minutos depois não
 * leva o cursor de onde o jogador o deixou (portão r2 da etapa 6, M3). Com atenção, `entryCursorUpgrade` cuida.
 */
export function entryCursorExpired(input: {
  moves: string;
  battle: string;
  attention: boolean;
}): boolean {
  return input.moves !== 'loading' && input.battle !== 'loading' && !input.attention;
}

export function entryCursorUpgrade<T>(input: {
  placed: T | null;
  active: T | null;
  better: T | null;
}): T | null {
  const { placed, active, better } = input;
  if (placed === null || active !== placed) return null;
  if (better === null || better === placed) return null;
  return better;
}
