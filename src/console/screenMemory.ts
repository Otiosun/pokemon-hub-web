/**
 * Memória das telas do console, só de view (Ruling 1): onde `#console-screen` estava rolado e qual item foi
 * aberto, uma entrada por tela ('pokedex', 'box', …). Vive em memória (some ao recarregar), como a sessão de
 * filtros do motor; uma tela nunca mexe na memória da outra.
 */
const scrolls = new Map<string, number>();
const items = new Map<string, string | null>();

export function rememberScreenScroll(screen: string, top: number): void {
  scrolls.set(screen, Number.isFinite(top) ? Math.max(0, Math.round(top)) : 0);
}

/** 0 se nunca gravado. */
export function readScreenScroll(screen: string): number {
  return scrolls.get(screen) ?? 0;
}

export function rememberScreenItem(screen: string, id: string | null): void {
  items.set(screen, id);
}

/** O último item aberto na tela (o cursor volta para ele), ou null. */
export function readScreenItem(screen: string): string | null {
  return items.get(screen) ?? null;
}

/**
 * O que o console já recebeu nesta sessão do navegador para os minis do LCD (G8; portão final, arte 2): o nível do
 * treinador e a contagem X/386. As telas que não declaram minis mostram isso em vez de alternar com "---/386".
 * Vive no `sessionStorage` (some ao fechar a aba); sem ele (aba privada, bloqueado), só na memória.
 */
const LEVEL_KEY = 'pokemon-beyond:console-mini-level';
const DEX_KEY = 'pokemon-beyond:console-mini-dex';
const OWNER_KEY = 'pokemon-beyond:console-mini-owner';

function readSession(key: string): string | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // sem armazenamento: fica só na memória
  }
}

const DEX_MINI = /^\d+\/386$/;
const LEVEL_MINI = /^Nv(\d+)$/;

let trainerLevel: number | null = (() => {
  const saved = Number(readSession(LEVEL_KEY));
  return Number.isInteger(saved) && saved > 0 ? saved : null;
})();
let dexMini: string | null = (() => {
  const saved = readSession(DEX_KEY);
  return saved && DEX_MINI.test(saved) ? saved : null;
})();

/**
 * De quem é a memória dos minis (polimento final): o jogador autenticado agora (`string`), ninguém (`null`, a sessão
 * deixou de ser autenticada) ou ainda não se sabe (`undefined`, a sessão carrega). Sem dono confirmado, nada
 * lembrado aparece; outro dono, ou nenhum, apaga o Nv e a contagem — outro jogador na mesma aba nunca vê os do
 * anterior. Idempotente: a casca chama a cada renderização, antes de ler os minis.
 */
let savedOwner: string | null = readSession(OWNER_KEY);
let activeOwner: string | null | undefined;

function forgetMinis(): void {
  trainerLevel = null;
  dexMini = null;
  writeSession(LEVEL_KEY, null);
  writeSession(DEX_KEY, null);
}

export function syncMiniOwner(owner: string | null | undefined): void {
  activeOwner = owner;
  if (owner === undefined || owner === savedOwner) return;
  forgetMinis();
  savedOwner = owner;
  writeSession(OWNER_KEY, owner);
}

/** O dono da memória a partir do estado da sessão do portal (só o que a casca precisa saber). */
export function miniOwner(session: {
  status: string;
  profile?: { playerId: string };
}): string | null | undefined {
  if (session.status === 'authenticated') return session.profile?.playerId ?? null;
  return session.status === 'loading' || session.status === 'unavailable' ? undefined : null;
}

const confirmed = () => activeOwner !== undefined && activeOwner !== null;

export function rememberTrainerLevel(level: number | null): void {
  trainerLevel = level;
  writeSession(LEVEL_KEY, level === null ? null : String(level));
}

/** O mini da direita fora da Jornada (G8): o nível conhecido, ou nada (nunca "Nv--"). */
export function knownLevelMini(): string {
  return trainerLevel === null || !confirmed() ? '' : `Nv${trainerLevel}`;
}

/** O mini da esquerda das telas sem contagem: a última X/386 recebida, ou nada. */
export function knownDexMini(): string {
  return confirmed() ? (dexMini ?? '') : '';
}

/** Guarda dos minis que uma tela declarou só a contagem X/386 e o nível Nv{n} (o resto é da própria tela). */
export function learnFromMinis(minis: { left?: string; right?: string }): void {
  if (minis.left && DEX_MINI.test(minis.left) && minis.left !== dexMini) {
    dexMini = minis.left;
    writeSession(DEX_KEY, dexMini);
  }
  const level = minis.right ? LEVEL_MINI.exec(minis.right) : null;
  if (level?.[1] && Number(level[1]) !== trainerLevel) rememberTrainerLevel(Number(level[1]));
}

/**
 * O clique abre aqui (A18)? Só o primário sem Ctrl/⌘/Shift/Alt; com modificador ou o botão do meio o navegador abre
 * outra aba ou janela, e a memória desta tela fica como estava.
 */
export function opensHere(event: {
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): boolean {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}
