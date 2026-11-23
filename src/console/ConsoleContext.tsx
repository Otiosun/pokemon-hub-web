import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  readSkin,
  readSoundOn,
  type SkinId,
  safeStorage,
  writeSkin,
  writeSoundOn,
} from './consolePrefs';

/** O que a tela atual declara para a moldura: barra, dicas, LCD preto e telinha verde. */
export type ConsoleChrome = {
  title: string;
  hints?: ReactNode;
  lcd?: { title: string; text: string };
  green?: string;
};

type ChromeUpdate = (current: ConsoleChrome | null) => ConsoleChrome | null;
type ChromeSetter = (update: ChromeUpdate) => void;

type PrefsValue = {
  skin: SkinId;
  setSkin: (id: SkinId) => void;
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
};

/** O Rotom avisa a casca que está falando (LED amarelo piscando); true soma, false tira. */
type TalkingSetter = (on: boolean) => void;

const ChromeSetterContext = createContext<ChromeSetter | null>(null);
const PrefsContext = createContext<PrefsValue | null>(null);
const TalkingContext = createContext<TalkingSetter | null>(null);

const FALLBACK_PREFS: PrefsValue = {
  skin: 'kanto',
  setSkin: () => undefined,
  soundOn: false,
  setSoundOn: () => undefined,
};

/** A tela atual declara barra, dicas, LCD e telinha verde; ao sair, a moldura volta ao padrão da seção. */
export function useConsoleChrome(chrome: ConsoleChrome): void {
  const setChrome = useContext(ChromeSetterContext);
  const { title, hints, green } = chrome;
  const lcdTitle = chrome.lcd?.title;
  const lcdText = chrome.lcd?.text;

  useEffect(() => {
    if (!setChrome) return;
    const entry: ConsoleChrome = {
      title,
      ...(hints !== undefined ? { hints } : {}),
      ...(lcdTitle !== undefined && lcdText !== undefined
        ? { lcd: { title: lcdTitle, text: lcdText } }
        : {}),
      ...(green !== undefined ? { green } : {}),
    };
    setChrome(() => entry);
    return () => setChrome((current) => (current === entry ? null : current));
  }, [setChrome, title, hints, lcdTitle, lcdText, green]);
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
  const [soundOn, setSoundState] = useState<boolean>(() => readSoundOn(safeStorage('local')));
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
    writeSoundOn(safeStorage('local'), on);
    setSoundState(on);
  }, []);

  const prefs = useMemo<PrefsValue>(
    () => ({ skin, setSkin, soundOn, setSoundOn }),
    [skin, setSkin, soundOn, setSoundOn],
  );

  return { chrome, setChrome, prefs, talking: talkers > 0, setTalking };
}

export function ConsoleProviders({
  setChrome,
  prefs,
  setTalking,
  children,
}: {
  setChrome: ChromeSetter;
  prefs: PrefsValue;
  setTalking: TalkingSetter;
  children: ReactNode;
}) {
  return (
    <ChromeSetterContext.Provider value={setChrome}>
      <PrefsContext.Provider value={prefs}>
        <TalkingContext.Provider value={setTalking}>{children}</TalkingContext.Provider>
      </PrefsContext.Provider>
    </ChromeSetterContext.Provider>
  );
}
