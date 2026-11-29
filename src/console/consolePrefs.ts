export type SkinId = 'kanto' | 'pikachu' | 'sombra' | 'mare' | 'champion' | 'perola';

export const SKINS: readonly { id: SkinId; name: string }[] = [
  { id: 'kanto', name: 'Kanto (clássica)' },
  { id: 'pikachu', name: 'Pikachu' },
  { id: 'sombra', name: 'Sombra' },
  { id: 'mare', name: 'Maré' },
  { id: 'champion', name: 'Champion Neon' },
  { id: 'perola', name: 'Pérola' },
];

const SKIN_KEY = 'pokemon-beyond:console-skin';
const SOUND_KEY = 'pokemon-beyond:console-sound';
export const LETTERS_KEY = 'pokemon-beyond:console-letters';

export function readSkin(storage: Storage | null): SkinId {
  try {
    const value = storage?.getItem(SKIN_KEY);
    return SKINS.find((skin) => skin.id === value)?.id ?? 'kanto';
  } catch {
    return 'kanto';
  }
}

export function writeSkin(storage: Storage | null, id: SkinId): void {
  try {
    storage?.setItem(SKIN_KEY, id);
  } catch {
    // armazenamento indisponível (modo privado): segue sem salvar
  }
}

export function cycleSkin(id: SkinId, step: 1 | -1): SkinId {
  const index = SKINS.findIndex((skin) => skin.id === id);
  const next = (Math.max(index, 0) + step + SKINS.length) % SKINS.length;
  return SKINS[next]?.id ?? 'kanto';
}

export function readSoundOn(storage: Storage | null): boolean {
  try {
    return storage?.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}

export function writeSoundOn(storage: Storage | null, on: boolean): void {
  try {
    storage?.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // armazenamento indisponível (modo privado): segue sem salvar
  }
}

/**
 * Som ligado/desligado espelhado em memória: sem storage (modo privado) ou com storage que lança, ligar o som
 * funciona do mesmo jeito até a página fechar; com storage, o valor salvo vale até a primeira mudança.
 */
export function createSoundSetting(storage: () => Storage | null): { get(): boolean; set(on: boolean): void } {
  let memory: boolean | null = null;
  return {
    get: () => memory ?? readSoundOn(storage()),
    set(on) {
      memory = on;
      writeSoundOn(storage(), on);
    },
  };
}

/** O som do console (casca e sfx leem o mesmo espelho). */
export const soundSetting = createSoundSetting(() => safeStorage('local'));

/** Atalhos de uma tecla (letras WASD, Z/J, X/K, C e Shift sozinho): ligados por padrão; Opções desliga (WCAG 2.1.4). */
export function readLettersOn(storage: Storage | null): boolean {
  try {
    return storage?.getItem(LETTERS_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function writeLettersOn(storage: Storage | null, on: boolean): void {
  try {
    storage?.setItem(LETTERS_KEY, on ? 'on' : 'off');
  } catch {
    // armazenamento indisponível (modo privado): segue sem salvar
  }
}

export function safeStorage(kind: 'local' | 'session'): Storage | null {
  try {
    const storage = kind === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
    return storage ?? null;
  } catch {
    return null;
  }
}
