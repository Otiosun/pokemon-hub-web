import { type KeyboardEvent, type MouseEvent, useRef, useState } from 'react';
import type {
  CollectionFilterState,
  CollectionPresenceFilter,
  CollectionShinyFilter,
  CollectionSort,
} from '../../../features/collection/collectionFilters';
import { sfx } from '../../sfx';
import { focusCursor } from '../../useConsoleInput';
import '../menu.css';

type Step = 1 | -1;
type Choice<T extends string> = readonly (readonly [value: T, label: string])[];

const PRESENCE: Choice<CollectionPresenceFilter> = [
  ['all', 'Todos'],
  ['team', 'No Time'],
  ['storage', 'Na Box'],
];
const SHINY: Choice<CollectionShinyFilter> = [
  ['all', 'Todos'],
  ['shiny', 'Somente shiny'],
  ['regular', 'Não shiny'],
];
const SORT: Choice<CollectionSort> = [
  ['dex', 'Nº da Pokédex'],
  ['name', 'Nome A—Z'],
  ['level-desc', 'Nível ↓'],
  ['level-asc', 'Nível ↑'],
];

function labelOf<T extends string>(choice: Choice<T>, value: T): string {
  return choice.find(([id]) => id === value)?.[1] ?? String(value);
}

function stepOf<T extends string>(choice: Choice<T>, value: T, step: Step): T {
  const at = Math.max(
    0,
    choice.findIndex(([id]) => id === value),
  );
  return (choice[(at + step + choice.length) % choice.length] ?? choice[0])?.[0] as T;
}

/** Quantos filtros da sub-tela estão fora do padrão (LOCAL, SHINY, ORDENAR). */
export function activeBoxFilterCount(filters: CollectionFilterState): number {
  return (
    (filters.presence !== 'all' ? 1 : 0) + (filters.shiny !== 'all' ? 1 : 0) + (filters.sort !== 'dex' ? 1 : 0)
  );
}

/** Uma linha ◀ valor ▶ como nas Opções do MENU e nos filtros da Pokédex. */
function FilterRow({
  label,
  hint,
  value,
  onStep,
}: {
  label: string;
  hint: string;
  value: string;
  onStep: (step: Step) => void;
}) {
  const mainRef = useRef<HTMLButtonElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    onStep(event.key === 'ArrowRight' ? 1 : -1);
  };
  const arrow = (step: Step) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const main = mainRef.current;
    if (main) focusCursor(main.closest<HTMLElement>('#console-screen') ?? main, main, { scroll: false });
    onStep(step);
  };
  return (
    <li className="hub-menu-row box-filter-row">
      <button
        ref={mainRef}
        type="button"
        className="hub-menu-row-main"
        data-cursor=""
        data-cursor-adjust="x"
        data-sfx=""
        data-lcd={hint}
        aria-label={`${label}: ${value}. ${hint}`}
        onClick={() => onStep(1)}
        onKeyDown={onKeyDown}
      >
        <b>{label}</b>
        <small>{hint}</small>
      </button>
      <button
        type="button"
        className="hub-menu-row-arrow"
        tabIndex={-1}
        aria-label={`${label}: anterior`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={arrow(-1)}
      >
        ◀
      </button>
      <span className="hub-menu-row-value box-filter-value">{value}</span>
      <button
        type="button"
        className="hub-menu-row-arrow"
        tabIndex={-1}
        aria-label={`${label}: próximo`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={arrow(1)}
      >
        ▶
      </button>
    </li>
  );
}

/**
 * Sub-tela de filtros da Box (dentro da mesma tela do console, nunca modal): LOCAL, SHINY e ORDENAR com
 * ◀ valor ▶; LIMPAR volta ao padrão do motor e VER RESULTADOS (o B) volta à lista TODOS.
 */
export function BoxFilters({
  filters,
  onPatch,
  onClear,
  onClose,
}: {
  filters: CollectionFilterState;
  onPatch: (patch: Partial<CollectionFilterState>) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [announce, setAnnounce] = useState('');
  const active = activeBoxFilterCount(filters);
  const step = (label: string, valueText: string, apply: () => void) => {
    apply();
    sfx.play('cursor');
    setAnnounce(`${label}: ${valueText}`);
  };

  return (
    <section className="box-filters" aria-labelledby="box-filters-title">
      <h2 className="cs-sr" id="box-filters-title">
        FILTROS
      </h2>
      <ul className="hub-menu-list box-filter-list">
        <FilterRow
          label="LOCAL"
          hint="No Time, na Box ou todos."
          value={labelOf(PRESENCE, filters.presence)}
          onStep={(dir) => {
            const next = stepOf(PRESENCE, filters.presence, dir);
            step('LOCAL', labelOf(PRESENCE, next), () => onPatch({ presence: next }));
          }}
        />
        <FilterRow
          label="SHINY"
          hint="Só os shiny, só os comuns ou todos."
          value={labelOf(SHINY, filters.shiny)}
          onStep={(dir) => {
            const next = stepOf(SHINY, filters.shiny, dir);
            step('SHINY', labelOf(SHINY, next), () => onPatch({ shiny: next }));
          }}
        />
        <FilterRow
          label="ORDENAR"
          hint="Ordem da lista."
          value={labelOf(SORT, filters.sort)}
          onStep={(dir) => {
            const next = stepOf(SORT, filters.sort, dir);
            step('ORDENAR', labelOf(SORT, next), () => onPatch({ sort: next }));
          }}
        />
      </ul>
      <p className="cs-sr" aria-live="polite">
        {announce}
      </p>
      <div className="box-filter-actions" data-cursor-cols="2">
        {/* aria-disabled: sem filtro ativo o LIMPAR continua no cursor e recusa no clique */}
        <button
          type="button"
          className="box-button"
          data-cursor=""
          data-sfx=""
          data-lcd={active ? 'Volta os filtros para o padrão.' : 'Nenhum filtro ativo.'}
          aria-disabled={!active}
          onClick={() => {
            if (!active) {
              sfx.play('error');
              return;
            }
            sfx.play('select');
            onClear();
            setAnnounce('Filtros limpos');
          }}
        >
          LIMPAR
        </button>
        <button
          type="button"
          className="box-button is-primary"
          data-cursor=""
          data-console-back=""
          data-lcd="Volta para a lista com estes filtros."
          onClick={onClose}
        >
          VER RESULTADOS
        </button>
      </div>
    </section>
  );
}
