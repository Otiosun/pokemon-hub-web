import { type FormEvent, useEffect, useRef, useState } from 'react';
import { PlateText } from '../../console/PlateText';
import {
  type AdminPlayerSearchItem,
  type AdminPlayerStatus,
  searchAdminPlayers,
} from '../../player-api/playerPortalAdminPlayersClient';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import { SheetPhrase } from '../../professor/player360/PlayerHero';
import { playerRow } from '../../professor/player360/player360View';
import '../../professor/admin.css';

const STATUSES: Array<{ value: '' | AdminPlayerStatus; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'ACTIVE', label: 'Ativos' },
  { value: 'SUSPENDED', label: 'Suspensos' },
  { value: 'ARCHIVED', label: 'Arquivados' },
];

const EMPTY_TEXT = 'Nenhum jogador encontrado. Ajuste a busca ou a situação.';
const ERROR_TEXT = 'Não foi possível consultar os jogadores. Nada foi alterado.';

function countText(n: number): string {
  return n === 1 ? '1 jogador na lista.' : `${n} jogadores na lista.`;
}

type SearchState = 'idle' | 'loading' | 'error';

/** O resultado de cada busca vai uma vez para a região única da página (a contagem, o vazio ou o erro). */
function useAnnounceSearch(searchState: SearchState, count: number) {
  const announce = useDeskAnnounce();
  const searched = useRef(false);
  useEffect(() => {
    if (searchState === 'loading') {
      searched.current = true;
      return;
    }
    if (!searched.current) return;
    if (searchState === 'error') announce(ERROR_TEXT);
    else announce(count === 0 ? EMPTY_TEXT : countText(count));
    // a contagem muda no mesmo render em que a busca termina: um anúncio por busca
  }, [searchState, count, announce]);
}

export function PlayerResults({
  players,
  searchState,
  nextCursor,
  onMore,
}: {
  players: AdminPlayerSearchItem[];
  searchState: SearchState;
  nextCursor: string | null;
  onMore(): void;
}) {
  useAnnounceSearch(searchState, players.length);
  return (
    <DeskPanel
      title="RESULTADOS"
      note={searchState === 'loading' ? 'Buscando…' : countText(players.length)}
    >
      {searchState === 'error' ? (
        <SheetPhrase text={ERROR_TEXT} tone="error" />
      ) : players.length === 0 && searchState === 'loading' ? (
        <SheetPhrase text="Buscando jogadores…" />
      ) : players.length === 0 ? (
        <SheetPhrase text={EMPTY_TEXT} />
      ) : (
        <>
          <div className="pd-rows-head" aria-hidden="true">
            <span>Nome</span>
            <span>Situação</span>
            <span>Nível</span>
            <span>Pontos</span>
            <span>Agora</span>
          </div>
          <ul className="pd-rows">
            {players.map((player) => {
              const row = playerRow(player);
              return (
                <li key={player.playerId}>
                  <a className="pd-row" href={`/admin/players/${player.playerId}`}>
                    <strong className="pd-row-name">{row.name}</strong>
                    <span
                      className="pd-row-cell"
                      data-status={player.status === 'SUSPENDED' ? 'attention' : undefined}
                    >
                      <span className="pd-row-label">Situação</span> {row.status}
                    </span>
                    <span className="pd-row-cell pd-num">
                      <span className="pd-row-label">Nível</span> {row.level}
                    </span>
                    <span className="pd-row-cell pd-num">
                      <span className="pd-row-label">Pontos</span> {row.points}
                    </span>
                    <span className="pd-row-cell">
                      <span className="pd-row-label">Agora</span> {row.live}
                    </span>
                    <span className="pd-row-arrow" aria-hidden="true">
                      ›
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {nextCursor && searchState !== 'error' ? (
        <div className="pd-more">
          <button
            className="pd-btn"
            type="button"
            disabled={searchState === 'loading'}
            onClick={onMore}
          >
            <PlateText text="CARREGAR MAIS" />
          </button>
        </div>
      ) : null}
    </DeskPanel>
  );
}

export function AdminPlayersPage() {
  const { state: admin, trainerName } = useDeskAccess();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'' | AdminPlayerStatus>('');
  const [players, setPlayers] = useState<AdminPlayerSearchItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [searchState, setSearchState] = useState<SearchState>('idle');

  const canReadPlayers =
    admin.status === 'admin' && admin.admin.capabilities.includes('player.read');

  const runSearch = async (append = false, cursor: string | null = null) => {
    setSearchState('loading');
    try {
      const result = await searchAdminPlayers({
        query,
        status,
        cursor,
        limit: 25,
      });
      if (result.status !== 'ok') {
        setPlayers([]);
        setNextCursor(null);
        setSearchState('error');
        return;
      }
      setPlayers((current) => (append ? [...current, ...result.players] : result.players));
      setNextCursor(result.nextCursor);
      setSearchState('idle');
    } catch {
      setSearchState('error');
    }
  };

  useEffect(() => {
    if (!canReadPlayers) return;

    let active = true;
    setSearchState('loading');
    void searchAdminPlayers({ limit: 25 })
      .then((result) => {
        if (!active) return;
        if (result.status !== 'ok') {
          setPlayers([]);
          setNextCursor(null);
          setSearchState('error');
          return;
        }
        setPlayers(result.players);
        setNextCursor(result.nextCursor);
        setSearchState('idle');
      })
      .catch(() => {
        if (active) setSearchState('error');
      });

    return () => {
      active = false;
    };
  }, [canReadPlayers]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void runSearch(false, null);
  };

  return (
    <DeskGate state={admin} allowed={canReadPlayers} loadingLabel="ABRINDO…">
      {admin.status === 'admin' ? (
        <ProfessorDesk
          module="players"
          title="JOGADORES"
          access={admin.admin}
          trainerName={trainerName}
        >
          <DeskPanel title="BUSCA">
            <form className="pd-search" onSubmit={submit}>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="BUSCAR TREINADOR" />
                </span>
                <input
                  className="pd-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Nome do treinador"
                  maxLength={80}
                />
              </label>
              <label className="pd-field">
                <span className="pd-field-label">
                  <PlateText text="SITUAÇÃO" />
                </span>
                <select
                  className="pd-input"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as '' | AdminPlayerStatus)}
                >
                  {STATUSES.map((item) => (
                    <option key={item.value || 'all'} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="pd-btn pd-btn-go"
                type="submit"
                disabled={searchState === 'loading'}
              >
                <PlateText text={searchState === 'loading' ? 'BUSCANDO…' : 'BUSCAR'} />
              </button>
            </form>
          </DeskPanel>

          <PlayerResults
            players={players}
            searchState={searchState}
            nextCursor={nextCursor}
            onMore={() => void runSearch(true, nextCursor)}
          />
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}
