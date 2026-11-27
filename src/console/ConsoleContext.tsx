import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { chromeHintsKey } from './consoleHints';
import { hubDepth, subscribeHubDepth } from './hubDepth';
import {
  readLettersOn,
  readSkin,
  type SkinId,
  safeStorage,
  soundSetting,
  writeLettersOn,
  writeSkin,
} from './consolePrefs';

/** O que a tela atual declara para a moldura: barra, dicas, LCD preto e telinha verde. */
export type ConsoleChrome = {
  title: string;
  hints?: ReactNode;
  lcd?: { title: string; text: string };
  green?: string;
  /** Contadores das duas telinhas abaixo do LCD; sem valor, o padrão da casca. */
  minis?: { left?: string; right?: string };
  /**
   * Sub-tela dentro da mesma rota (ex.: FILTROS do índice): trocar o valor passa a mesma cortina e a mesma
   * trava de clique das sub-telas do MENU (I2).
   */
  subview?: string;
  /**
   * Há conteúdo da tela abaixo do que se vê: o ▼ vermelho aparece na ponta direita da barra de dicas (E1), o mesmo
   * em todas as telas que rolam.
   */
  more?: boolean;
};

type ChromeUpdate = (current: ConsoleChrome | null) => ConsoleChrome | null;
type ChromeSetter = (update: ChromeUpdate) => void;

type PrefsValue = {
  skin: SkinId;
  setSkin: (id: SkinId) => void;
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
  lettersOn: boolean;
  setLettersOn: (on: boolean) => void;
};

/** Botão físico de que a tela está falando (a Ajuda acende a tecla enquanto o Rotom fala dela). */
export type ConsoleHintKey = 'dpad' | 'a' | 'b' | 'start' | 'select' | 'skin';
type HintSetter = (key: ConsoleHintKey | null) => void;

/** O Rotom avisa a casca que está falando (LED amarelo piscando); true soma, false tira. */
type TalkingSetter = (on: boolean) => void;

const ChromeSetterContext = createContext<ChromeSetter | null>(null);
const PrefsContext = createContext<PrefsValue | null>(null);
const TalkingContext = createContext<TalkingSetter | null>(null);
const HintContext = createContext<HintSetter | null>(null);
const RouteContext = createContext<string | null>(null);

const FALLBACK_PREFS: PrefsValue = {
  skin: 'kanto',
  setSkin: () => undefined,
  soundOn: false,
  setSoundOn: () => undefined,
  lettersOn: true,
  setLettersOn: () => undefined,
};

/**
 * A rota comprometida pelo App (o caminho da tela que está de fato na tela), ou null fora do console.
 * Muda junto com a troca de tela, não antes (a URL muda antes da transição do App terminar): é o gatilho certo
 * para efeitos de rota dentro do console, como restaurar a rolagem do índice da Pokédex (etapa 2).
 */
export function useConsoleRoute(): string | null {
  return useContext(RouteContext);
}

/** Enquanto montado, a casca acende o botão físico `key`. Fora do console, não faz nada. */
export function useConsoleHint(key: ConsoleHintKey | null): void {
  const setHint = useContext(HintContext);
  useEffect(() => {
    if (!setHint) return;
    setHint(key);
    return () => setHint(null);
  }, [key, setHint]);
}

/** Atalhos de uma tecla (letras e Shift sozinho), o interruptor de Opções (Ruling 12). */
export function useConsoleLetters(): { on: boolean; setOn(on: boolean): void } {
  const prefs = useContext(PrefsContext) ?? FALLBACK_PREFS;
  return { on: prefs.lettersOn, setOn: prefs.setLettersOn };
}

/**
 * A tela atual declara barra, dicas, LCD e telinha verde; ao sair, a moldura volta ao padrão da seção.
 *
 * `minis` é comparado por valor (left/right), então pode ser um objeto inline.
 * `hints` deve ser constante (fora do componente) ou memorizado (`useMemo`): as dicas são comparadas por uma
 * chave estável (as chaves dos itens de `consoleHints`), não pelo ReactNode, então dicas novas com as mesmas
 * chaves não são reenviadas — e um ReactNode montado a cada render não faz a moldura renderizar sem fim.
 */
export function useConsoleChrome(chrome: ConsoleChrome): void {
  const setChrome = useContext(ChromeSetterContext);
  const { title, hints, green, subview, more } = chrome;
  const lcdTitle = chrome.lcd?.title;
  const lcdText = chrome.lcd?.text;
  const minisLeft = chrome.minis?.left;
  const minisRight = chrome.minis?.right;
  const hintsKey = chromeHintsKey(hints);
  const hintsRef = useRef(hints);
  hintsRef.current = hints;

  // Antes de pintar (M9): uma sub-tela nova (FILTROS) chega à casca no mesmo quadro em que é desenhada, e a
  // cortina já cobre esse quadro (o efeito de layout da casca roda na mesma passada, antes da pintura).
  // biome-ignore lint/correctness/useExhaustiveDependencies: as dicas entram pela chave estável (hintsKey)
  useLayoutEffect(() => {
    const hints = hintsRef.current;
    if (!setChrome) return;
    const entry: ConsoleChrome = {
      title,
      ...(hints !== undefined ? { hints } : {}),
      ...(lcdTitle !== undefined && lcdText !== undefined
        ? { lcd: { title: lcdTitle, text: lcdText } }
        : {}),
      ...(green !== undefined ? { green } : {}),
      ...(subview !== undefined ? { subview } : {}),
      ...(more ? { more: true } : {}),
      ...(minisLeft !== undefined || minisRight !== undefined
        ? {
            minis: {
              ...(minisLeft !== undefined ? { left: minisLeft } : {}),
              ...(minisRight !== undefined ? { right: minisRight } : {}),
            },
          }
        : {}),
    };
    setChrome(() => entry);
    return () => setChrome((current) => (current === entry ? null : current));
  }, [setChrome, title, hintsKey, lcdTitle, lcdText, green, subview, more, minisLeft, minisRight]);
}

/** Profundidade do Hub (0 = tela raiz): decide a dica do B ("voltar" ou "START menu"). */
export function useConsoleDepth(): number {
  return useSyncExternalStore(subscribeHubDepth, hubDepth, hubDepth);
}

/** Enquanto `on`, a casca pisca o LED amarelo (classe .is-talking). Fora do console, não faz nada. */
export function useConsoleTalking(on: boolean): void {
  const setTalking = useContext(TalkingContext);
  useEffect(() => {
    if (!on || !setTalking) return;
    setTalking(true);
    return () => setTalking(false);
  }, [on, setTalking]);
}

export function useConsoleSkin(): { skin: SkinId; setSkin(id: SkinId): void } {
  const prefs = useContext(PrefsContext) ?? FALLBACK_PREFS;
  return { skin: prefs.skin, setSkin: prefs.setSkin };
}

export function useConsoleSound(): { on: boolean; setOn(on: boolean): void } {
  const prefs = useContext(PrefsContext) ?? FALLBACK_PREFS;
  return { on: prefs.soundOn, setOn: prefs.setSoundOn };
}

/** Estado que só a casca guarda: a moldura declarada pela tela e as preferências salvas. */
export function useConsoleShellState() {
  const [chrome, setChromeState] = useState<ConsoleChrome | null>(null);
  const [skin, setSkinState] = useState<SkinId>(() => readSkin(safeStorage('local')));
  const [soundOn, setSoundState] = useState<boolean>(() => soundSetting.get());
  const [lettersOn, setLettersState] = useState<boolean>(() => readLettersOn(safeStorage('local')));
  const [hint, setHint] = useState<ConsoleHintKey | null>(null);
  // Contador: duas falas ao mesmo tempo não apagam o LED uma da outra.
  const [talkers, setTalkers] = useState(0);
  const setTalking = useCallback<TalkingSetter>(
    (on) => setTalkers((n) => Math.max(0, n + (on ? 1 : -1))),
    [],
  );

  const setChrome = useCallback<ChromeSetter>((update) => setChromeState(update), []);
  const setSkin = useCallback((id: SkinId) => {
    writeSkin(safeStorage('local'), id);
    setSkinState(id);
  }, []);
  const setSoundOn = useCallback((on: boolean) => {
    soundSetting.set(on);
    setSoundState(on);
  }, []);

  const setLettersOn = useCallback((on: boolean) => {
    writeLettersOn(safeStorage('local'), on);
    setLettersState(on);
  }, []);

  const prefs = useMemo<PrefsValue>(
    () => ({ skin, setSkin, soundOn, setSoundOn, lettersOn, setLettersOn }),
    [skin, setSkin, soundOn, setSoundOn, lettersOn, setLettersOn],
  );

  return { chrome, setChrome, prefs, talking: talkers > 0, setTalking, hint, setHint };
}

export function ConsoleProviders({
  setChrome,
  prefs,
  setTalking,
  setHint,
  path,
  children,
}: {
  setChrome: ChromeSetter;
  prefs: PrefsValue;
  setTalking: TalkingSetter;
  setHint: HintSetter;
  path: string;
  children: ReactNode;
}) {
  return (
    <ChromeSetterContext.Provider value={setChrome}>
      <PrefsContext.Provider value={prefs}>
        <TalkingContext.Provider value={setTalking}>
          <HintContext.Provider value={setHint}>
            <RouteContext.Provider value={path}>{children}</RouteContext.Provider>
          </HintContext.Provider>
        </TalkingContext.Provider>
      </PrefsContext.Provider>
    </ChromeSetterContext.Provider>
  );
}
