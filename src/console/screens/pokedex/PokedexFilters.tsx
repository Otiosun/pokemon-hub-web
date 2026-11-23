import { type KeyboardEvent, type MouseEvent, type ReactNode, useRef } from 'react';
import type {
  PokedexDiscoveryFilter,
  PokedexRegionFilter,
} from '../../../features/pokedex/pokedexIndexSession';
import type { PokedexShinyFilter } from '../../../features/pokedex/pokedexShinyFilter';
import { POKEDEX_TYPE_FILTERS } from '../../../features/pokedex/pokedexTypeFilter';
import { typeAccent } from '../../../features/pokemon-detail/fieldDexSpecies';
import { TypeIcon } from '../../../visual-assets/TypeIcon';
import { sfx } from '../../sfx';
import { focusCursor } from '../../useConsoleInput';
import '../menu.css';
// O CSS da tela inteira do índice (grade, cartões, busca) entra por aqui: a página não importa CSS próprio.
import './pokedex-index.css';

type Step = 1 | -1;

export const REGION_FILTERS: readonly PokedexRegionFilter[] = ['Todos', 'Kanto', 'Johto', 'Hoenn'];
export const DISCOVERY_FILTERS: readonly PokedexDiscoveryFilter[] = [
  'Todos',
  'Avistados',
  'Capturados',
  'Desconhecidos',
];
const SHINY_FILTERS: readonly PokedexShinyFilter[] = ['Todos', 'Shiny'];
const TYPE_SLUGS: readonly (string | null)[] = [null, ...POKEDEX_TYPE_FILTERS.map((item) => item.slug)];

function cycle<T>(list: readonly T[], current: T, step: Step): T {
  const at = Math.max(0, list.indexOf(current));
  return list[(at + step + list.length) % list.length] as T;
}

/**
 * Uma linha de filtro: ◀ valor ▶ como nas Opções do MENU. A troca para o próximo valor; ◀ ▶ (setas ou o
 * direcional, que chega como ArrowLeft/ArrowRight por `data-cursor-adjust`) andam nos dois sentidos.
 */
function FilterRow({
  label,
  hint,
  value,
  valueText,
  lcd,
  onStep,
}: {
  label: string;
  hint: string;
  value: ReactNode;
  valueText: string;
  lcd: string;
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
    <li className="hub-menu-row pdx-filter-row">
      <button
        ref={mainRef}
        type="button"
        className="hub-menu-row-main"
        data-cursor=""
        data-cursor-adjust="x"
        data-sfx=""
        data-lcd={lcd}
        aria-label={`${label}: ${valueText}. ${hint}`}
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
      <span className="hub-menu-row-value pdx-filter-value" aria-live="polite">
        {value}
      </span>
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
 * Sub-tela de filtros do índice (dentro da mesma tela do console, nunca um modal de página):
 * REGIÃO, DESCOBERTA, SHINY e TIPO com ◀ valor ▶; LIMPAR e VER REGISTROS (B volta à grade).
 * As regras de cada filtro ficam na página (chooseDiscovery, chooseType, clearFilters).
 */
export function PokedexFilters({
  region,
  discovery,
  shiny,
  shinyReady,
  typeSlug,
  typeFailed,
  activeFilterCount,
  onRegion,
  onDiscovery,
  onShiny,
  onType,
  onClear,
  onClose,
}: {
  region: PokedexRegionFilter;
  discovery: PokedexDiscoveryFilter;
  shiny: PokedexShinyFilter;
  shinyReady: boolean;
  typeSlug: string | null;
  typeFailed: boolean;
  activeFilterCount: number;
  onRegion: (next: PokedexRegionFilter) => void;
  onDiscovery: (next: PokedexDiscoveryFilter) => void;
  onShiny: (next: PokedexShinyFilter) => void;
  onType: (next: string | null) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const activeType = typeSlug ? (POKEDEX_TYPE_FILTERS.find((item) => item.slug === typeSlug) ?? null) : null;
  const shinyLabel = shiny === 'Shiny' ? 'Registrado' : 'Todos';

  const step = (play: () => void) => {
    play();
    sfx.play('cursor');
  };

  return (
    <section className="pdx-filters" aria-labelledby="pdx-filters-title">
      <h2 className="cs-sr" id="pdx-filters-title">
        FILTROS
      </h2>
      <ul className="hub-menu-list pdx-filter-list">
        <FilterRow
          label="REGIÃO"
          hint="Kanto 1–151, Johto 152–251, Hoenn 252–386."
          value={region}
          valueText={region}
          lcd="Região do registro. ◀ ▶ troca."
          onStep={(dir) => step(() => onRegion(cycle(REGION_FILTERS, region, dir)))}
        />
        <FilterRow
          label="DESCOBERTA"
          hint="Avistados, capturados ou ainda desconhecidos."
          value={discovery}
          valueText={discovery}
          lcd="O que você já encontrou. ◀ ▶ troca."
          onStep={(dir) => step(() => onDiscovery(cycle(DISCOVERY_FILTERS, discovery, dir)))}
        />
        <FilterRow
          label="SHINY"
          hint={
            shinyReady
              ? 'Só espécies com shiny registrado.'
              : 'Histórico shiny ainda não está disponível nesta versão do Hub.'
          }
          value={shinyLabel}
          valueText={shinyLabel}
          lcd={shinyReady ? 'Shiny registrado. ◀ ▶ troca.' : 'Histórico shiny indisponível.'}
          onStep={(dir) => {
            if (!shinyReady) {
              sfx.play('error');
              return;
            }
            step(() => onShiny(cycle(SHINY_FILTERS, shiny, dir)));
          }}
        />
        <FilterRow
          label="TIPO"
          hint={typeFailed ? 'Não foi possível aplicar este tipo agora.' : 'Só espécies já descobertas.'}
          value={
            activeType ? (
              <span className="pdx-filter-type">
                <TypeIcon type={activeType.label} fallbackColor={typeAccent(activeType.label)} />
                {activeType.label}
              </span>
            ) : (
              'Todos'
            )
          }
          valueText={activeType?.label ?? 'Todos'}
          lcd="Tipo das espécies descobertas. ◀ ▶ troca."
          onStep={(dir) => step(() => onType(cycle(TYPE_SLUGS, typeSlug, dir)))}
        />
      </ul>
      <div className="pdx-filter-actions" data-cursor-cols="2">
        <button
          type="button"
          className="pdx-button"
          data-cursor=""
          data-lcd="Volta todos os filtros para Todos."
          disabled={!activeFilterCount}
          onClick={onClear}
        >
          LIMPAR
        </button>
        <button
          type="button"
          className="pdx-button is-primary"
          data-cursor=""
          data-console-back=""
          data-lcd="Volta para a grade com estes filtros. B também."
          onClick={onClose}
        >
          VER REGISTROS
        </button>
      </div>
    </section>
  );
}
