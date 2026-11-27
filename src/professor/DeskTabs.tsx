import { createContext, type KeyboardEvent, type ReactNode, useContext, useId } from 'react';
import { PlateText } from '../console/PlateText';

/** ← → Home End: a aba seguinte (dá a volta nas pontas); outra tecla, nada. */
export function tabAfterKey(key: string, index: number, total: number): number | null {
  if (total < 1) return null;
  if (key === 'ArrowRight') return (index + 1) % total;
  if (key === 'ArrowLeft') return (index - 1 + total) % total;
  if (key === 'Home') return 0;
  if (key === 'End') return total - 1;
  return null;
}

type TabsContext = { base: string; active: string };
const Tabs = createContext<TabsContext | null>(null);

const tabId = (base: string, id: string) => `${base}-tab-${id}`;
const panelId = (base: string, id: string) => `${base}-panel-${id}`;

/**
 * Abas da mesa (Player 360). Os painéis (`DeskTabPanel`) ficam todos no DOM e os inativos só com `hidden`: rascunho,
 * motivo e pedido em andamento continuam vivos ao trocar de aba.
 */
export function DeskTabs({
  label,
  tabs,
  active,
  onChange,
  children,
}: {
  label: string;
  /** `badgeNote`: o que o selo conta, só para o leitor de tela ("itens", "Pokémon"). */
  tabs: readonly { id: string; label: string; badge?: string; badgeNote?: string }[];
  active: string;
  onChange(id: string): void;
  children: ReactNode;
}) {
  const base = useId();

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = tabAfterKey(event.key, index, tabs.length);
    if (next === null) return;
    event.preventDefault();
    const tab = tabs[next];
    if (!tab) return;
    onChange(tab.id);
    document.getElementById(tabId(base, tab.id))?.focus();
  };

  return (
    <Tabs.Provider value={{ base, active }}>
      <div className="pd-tabs">
        <div className="pd-tablist" role="tablist" aria-label={label}>
          {tabs.map((tab, index) => {
            const selected = tab.id === active;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={tabId(base, tab.id)}
                className="pd-tab"
                aria-selected={selected}
                aria-controls={panelId(base, tab.id)}
                tabIndex={selected ? 0 : -1}
                onClick={() => onChange(tab.id)}
                onKeyDown={(event) => onKeyDown(event, index)}
              >
                <span className="pd-tab-label">
                  <PlateText text={tab.label} />
                </span>
                {tab.badge ? (
                  <span className="pd-tab-badge">
                    {tab.badge}
                    {tab.badgeNote ? <span className="pd-sr"> {tab.badgeNote}</span> : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {children}
      </div>
    </Tabs.Provider>
  );
}

/** O painel de uma aba: escondido só pelo atributo `hidden`, nunca desmontado. */
export function DeskTabPanel({ id, children }: { id: string; children: ReactNode }) {
  const tabs = useContext(Tabs);
  const base = tabs?.base ?? 'pd';
  const hidden = tabs ? tabs.active !== id : false;
  return (
    <section
      className="pd-tabpanel"
      role="tabpanel"
      id={panelId(base, id)}
      aria-labelledby={tabId(base, id)}
      hidden={hidden}
      tabIndex={hidden ? undefined : 0}
    >
      {children}
    </section>
  );
}
