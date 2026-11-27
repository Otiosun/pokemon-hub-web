import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';

type Announce = (text: string) => void;

const AnnounceContext = createContext<Announce>(() => undefined);

/**
 * A região única `role="status"` da página (plano: uma por página, fora dos painéis). Os painéis mostram as mensagens
 * no próprio corpo e mandam o texto para cá uma vez, com `useDeskAnnounce`.
 */
export function DeskStatusProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState({ text: '', n: 0 });
  // O mesmo texto duas vezes seguidas também é lido: a chave muda e o leitor de tela ouve de novo.
  const announce = useCallback<Announce>((text) => {
    setMessage((current) => ({ text, n: current.n + 1 }));
  }, []);
  const value = useMemo(() => announce, [announce]);
  return (
    <AnnounceContext.Provider value={value}>
      {children}
      <DeskStatus text={message.text} n={message.n} />
    </AnnounceContext.Provider>
  );
}

export function DeskStatus({ text, n }: { text: string; n: number }) {
  return (
    <p className="pd-live" role="status">
      <span key={n}>{text}</span>
    </p>
  );
}

/** Escreve na região única da página (fora da mesa, não faz nada). */
export function useDeskAnnounce(): (text: string) => void {
  return useContext(AnnounceContext);
}
