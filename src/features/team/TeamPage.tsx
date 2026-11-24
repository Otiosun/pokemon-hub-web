import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ChooseMenu } from '../../console/ChooseMenu';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { RotomDialog } from '../../console/RotomDialog';
import { readScreenItem, readScreenScroll, rememberScreenItem, rememberScreenScroll } from '../../console/screenMemory';
import {
  firstFreeBoxTarget,
  hpRatio,
  hpTone,
  teamEmptyOptions,
  teamHints,
  teamMemberOptions,
  teamMoveMessage,
  teamSendMessage,
  teamSlotLcd,
  teamSwapMessage,
} from '../../console/screens/team/teamView';
import { sfx } from '../../console/sfx';
import { focusCursor } from '../../console/useConsoleInput';
import type { PlayerPortalBrowserSessionState } from '../../player-api/playerPortalBrowserSession';
import {
  movePlayerPortalPokemon,
  type PlayerPortalRosterPlacement,
} from '../../player-api/playerPortalRosterClient';
import { OwnedPokemonImage } from '../../visual-assets/PokemonPreviewImage';
import { blocksLastTeamMemberBoxMove } from '../collection/collectionOrganizerRules';
import { createOwnedPokemonView, type OwnedPokemonView } from '../collection/ownedPokemonView';
import { useOwnedPokemonCollection } from '../collection/useOwnedPokemonCollection';
import '../../console/screens/team/team-screen.css';

type TeamPageProps = {
  playerPortalSession: PlayerPortalBrowserSessionState;
};

/** Memória da tela (screenMemory): o membro aberto e a rolagem ficam em 'team'. */
const SCREEN = 'team';
const TEAM_SLOTS = [1, 2, 3, 4, 5, 6] as const;

type ScreenView = 'list' | 'bring';
/** Um item já desenhado, ou seletores do próximo desenho (o primeiro que existir). */
type PendingFocus = HTMLElement | readonly string[] | null;
type Choose = { kind: 'member' | 'empty'; slot: number; n: number };

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isTeamRoute(route: string | null): boolean {
  if (route === null) return false;
  const path = route.split(/[?#]/)[0];
  return path === '/team' || path === '/team/';
}

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

/** Clique que abre aqui mesmo (sem nova aba): só esse vira menu de escolha. */
function isPlainClick(event: MouseEvent) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

/** Sprite de pixel do Pokémon do jogador, respeitando a forma; sem sprite (ou sem catálogo), o "?" de reserva. */
function TeamSprite({ pokemon, eager = false }: { pokemon: OwnedPokemonView; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (pokemon.dex === null || failed) {
    return (
      <span className="team-sprite-missing" aria-hidden="true">
        ?
      </span>
    );
  }
  const onErrorCapture = (event: SyntheticEvent<HTMLElement>) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.dataset.assetRole === 'pixel') setFailed(true);
  };
  return (
    <span className="team-sprite" onErrorCapture={onErrorCapture}>
      <OwnedPokemonImage
        dex={pokemon.dex}
        assetRole="pixel"
        shiny={pokemon.shiny}
        formSlug={pokemon.formSlug}
        speciesSlug={pokemon.speciesSlug}
        alt=""
        aria-hidden="true"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fallbackLabel="?"
      />
    </span>
  );
}

/** Uma linha do Time no material do protótipo (.mon): número do slot, sprite, apelido, Nv e barra de HP. */
function MonBody({ pokemon, slot }: { pokemon: OwnedPokemonView; slot: number }) {
  const tone = hpTone(pokemon.currentHp, pokemon.maxHp);
  return (
    <>
      <span className="team-mon-no" aria-hidden="true">
        {slot}
      </span>
      <span className="team-mon-art" aria-hidden="true">
        <TeamSprite pokemon={pokemon} eager />
      </span>
      <span className="team-mon-main" aria-hidden="true">
        <b>{pokemon.nickname}</b>
        {pokemon.nickname !== pokemon.species ? <small>{pokemon.species}</small> : null}
        {pokemon.shiny ? <i className="team-mon-shiny">✦</i> : null}
      </span>
      <span className="team-mon-lv" aria-hidden="true">
        Nv{pokemon.level}
      </span>
      <span className={`team-hp is-${tone}`} aria-hidden="true">
        <em>HP</em>
        <span className="team-hp-bar">
          <i style={{ '--k': hpRatio(pokemon.currentHp, pokemon.maxHp) } as CSSProperties} />
        </span>
      </span>
      <span className="team-mon-hp" aria-hidden="true">
        {pokemon.currentHp}/{pokemon.maxHp ?? '—'}
      </span>
    </>
  );
}

function EmptyBody({ slot }: { slot: number }) {
  return (
    <>
      <span className="team-mon-no" aria-hidden="true">
        {slot}
      </span>
      <span className="team-mon-empty" aria-hidden="true">
        VAZIO
      </span>
    </>
  );
}

/**
 * Estado da tela dito pelo Rotom (DA §5 "Estados"): placa curta em Press Start, frase inteira na fala do Rotom,
 * a pokébola apagada como peça de pixel.
 */
function TeamState({ plate, line }: { plate: string; line: string }) {
  const lines = useMemo(() => [line], [line]);
  return (
    <div className="team-state">
      <i className="team-state-ball" aria-hidden="true" />
      <h2 className="team-state-plate">{plate}</h2>
      <RotomDialog lines={lines} />
    </div>
  );
}

/**
 * Time como tela do console (protótipo SCREENS.party): seis linhas .mon; A abre RESUMO · MOVER · ENVIAR À BOX ·
 * CANCELAR (no vazio, TRAZER DA BOX · CANCELAR); MOVER pergunta "MOVER PARA ONDE?" e A no outro slot troca.
 */
export function TeamPage({ playerPortalSession }: TeamPageProps) {
  const collection = useOwnedPokemonCollection();
  const [view, setView] = useState<ScreenView>('list');
  const [choose, setChoose] = useState<Choose | null>(null);
  const [movingId, setMovingId] = useState('');
  const [bringSlot, setBringSlot] = useState<number | null>(null);
  const [organizingStatus, setOrganizingStatus] = useState<'idle' | 'saving'>('idle');
  const [organizingMessage, setOrganizingMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [boxQuery, setBoxQuery] = useState('');
  const depth = useConsoleDepth();
  const route = useConsoleRoute();

  const sectionRef = useRef<HTMLElement>(null);
  const searchKeyRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const allowNavRef = useRef(false);
  const pendingFocusRef = useRef<PendingFocus>(null);
  const [initialScreen] = useState(() => ({ top: readScreenScroll(SCREEN), item: readScreenItem(SCREEN) }));
  const restoredRef = useRef(false);
  const recordingRef = useRef(false);
  const quietRef = useRef(false);
  quietRef.current = view !== 'list';

  const pokemon = useMemo(
    () => (collection.status === 'authenticated' ? createOwnedPokemonView(collection.pokemon) : []),
    [collection],
  );
  const team = useMemo(
    () =>
      pokemon
        .filter((item) => item.teamSlot !== null)
        .sort((left, right) => (left.teamSlot ?? 99) - (right.teamSlot ?? 99)),
    [pokemon],
  );
  const storage = useMemo(
    () =>
      pokemon
        .filter((item) => item.teamSlot === null)
        .sort(
          (left, right) =>
            (left.boxNo ?? 999) - (right.boxNo ?? 999) ||
            (left.storageSlot ?? 999) - (right.storageSlot ?? 999),
        ),
    [pokemon],
  );
  const visibleStorage = useMemo(() => {
    const needle = normalize(boxQuery);
    if (!needle) return storage;
    return storage.filter(
      (item) => normalize(item.nickname).includes(needle) || normalize(item.species).includes(needle),
    );
  }, [boxQuery, storage]);
  const teamBySlot = useMemo(() => new Map(team.map((item) => [item.teamSlot, item] as const)), [team]);
  // ENVIAR À BOX: o mesmo destino de antes (primeiro slot livre da primeira Box com espaço).
  const boxTarget = useMemo(() => firstFreeBoxTarget(pokemon), [pokemon]);
  const movingPokemon = movingId ? (pokemon.find((item) => item.instanceId === movingId) ?? null) : null;
  const ready = collection.status === 'authenticated';
  const saving = organizingStatus === 'saving';

  // O cursor vai para onde a última ação pediu (um item já desenhado, ou um seletor do próximo desenho).
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    const screen = consoleScreen();
    if (!screen) return;
    const target =
      pending instanceof HTMLElement
        ? pending
        : pending
            .map((selector) => sectionRef.current?.querySelector<HTMLElement>(selector) ?? null)
            .find((found) => found !== null);
    pendingFocusRef.current = null;
    if (target?.isConnected) focusCursor(screen, target);
  });

  // Grava a rolagem de #console-screen (um quadro por vez), só na lista e depois da restauração.
  useEffect(() => {
    const screen = consoleScreen();
    if (!screen) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (recordingRef.current && !quietRef.current) rememberScreenScroll(SCREEN, screen.scrollTop);
      });
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      screen.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Volta da ficha: a rolagem e o cursor voltam ao membro aberto e a ficha encolhe até a linha dele.
  // Um quadro depois: a casca volta a tela ao topo no efeito da troca de rota.
  const onTeamRoute = isTeamRoute(route);
  useEffect(() => {
    if (!onTeamRoute || !ready || restoredRef.current) return;
    const pending = initialScreen;
    const frame = requestAnimationFrame(() => {
      restoredRef.current = true;
      const screen = consoleScreen();
      if (!screen) return;
      screen.scrollTop = pending.top;
      recordingRef.current = true;
      rememberScreenItem(SCREEN, null);
      const row = pending.item
        ? sectionRef.current?.querySelector<HTMLElement>(`[data-instance="${pending.item}"]`)
        : null;
      if (!row) {
        shrinkTo(null);
        return;
      }
      focusCursor(screen, row);
      shrinkTo(row.getBoundingClientRect());
    });
    return () => cancelAnimationFrame(frame);
  }, [onTeamRoute, ready, initialScreen]);

  // Troca entre a lista e TRAZER DA BOX: a sub-tela abre no topo com o cursor no primeiro Pokémon; a volta
  // devolve a rolagem da lista (o cursor vai para o slot, pedido por quem fechou).
  const previousViewRef = useRef<ScreenView>(view);
  const listTopRef = useRef(0);
  useEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    const screen = consoleScreen();
    if (!screen) return;
    if (view === 'bring') {
      screen.scrollTop = 0;
      const first =
        sectionRef.current?.querySelector<HTMLElement>('.team-bring-list [data-cursor]') ?? searchKeyRef.current;
      if (first) focusCursor(screen, first);
      return;
    }
    screen.scrollTop = listTopRef.current;
  }, [view]);

  const say = (text: string, error = false) => setOrganizingMessage({ text, error });

  const persistMove = async ({
    pokemonInstanceId,
    target,
    successMessage,
    focus,
  }: {
    pokemonInstanceId: string;
    target: PlayerPortalRosterPlacement;
    successMessage: string;
    focus: readonly string[];
  }): Promise<boolean> => {
    if (organizingStatus === 'saving') return false;
    setOrganizingStatus('saving');
    say('Salvando formação oficial…');

    try {
      const result = await movePlayerPortalPokemon({ pokemonInstanceId, target });
      if (result.status === 'unauthenticated') {
        say('Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.', true);
        return false;
      }
      collection.replacePokemon(result.pokemon);
      setMovingId('');
      say(successMessage);
      pendingFocusRef.current = focus;
      return true;
    } catch {
      say('Não foi possível alterar a formação agora.', true);
      return false;
    } finally {
      setOrganizingStatus('idle');
    }
  };

  // A numa linha: o menu de escolha (protótipo party). Clique com modificador abre a ficha em outra aba.
  const onMemberClick = (event: MouseEvent<HTMLAnchorElement>, slot: number) => {
    if (allowNavRef.current) {
      allowNavRef.current = false;
      return;
    }
    if (!isPlainClick(event)) return;
    event.preventDefault();
    openerRef.current = event.currentTarget;
    setChoose((current) => ({ kind: 'member', slot, n: (current?.n ?? 0) + 1 }));
  };

  const onEmptyClick = (event: MouseEvent<HTMLButtonElement>, slot: number) => {
    openerRef.current = event.currentTarget;
    setChoose((current) => ({ kind: 'empty', slot, n: (current?.n ?? 0) + 1 }));
  };

  const closeChoose = (focusOpener: boolean) => {
    setChoose(null);
    if (focusOpener && openerRef.current) pendingFocusRef.current = openerRef.current;
  };

  const openSummary = (member: OwnedPokemonView) => {
    const anchor = openerRef.current;
    setChoose(null);
    if (!(anchor instanceof HTMLAnchorElement) || !anchor.isConnected) return;
    rememberScreenItem(SCREEN, member.instanceId);
    const screen = consoleScreen();
    if (screen && recordingRef.current) rememberScreenScroll(SCREEN, screen.scrollTop);
    // A linha cresce até virar a ficha (DA §7.3).
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    allowNavRef.current = true;
    anchor.click();
    allowNavRef.current = false;
  };

  const startMove = (member: OwnedPokemonView) => {
    setChoose(null);
    if (saving) return;
    setMovingId(member.instanceId);
    say(`${member.nickname} selecionado. Toque em outro slot para mover.`);
    pendingFocusRef.current = [`[data-instance="${member.instanceId}"]`];
  };

  const cancelMove = () => {
    const id = movingId;
    setMovingId('');
    say('Seleção cancelada.');
    pendingFocusRef.current = [`[data-instance="${id}"]`];
  };

  // A num slot no modo mover: o próprio slot cancela; outro slot troca (ou recebe, se vazio).
  const moveTo = (slotNo: number) => {
    if (!movingPokemon) return;
    if (saving) {
      sfx.play('error');
      return;
    }
    if (movingPokemon.teamSlot === slotNo) {
      sfx.play('cursor');
      cancelMove();
      return;
    }
    const occupant = teamBySlot.get(slotNo) ?? null;
    sfx.play('select');
    void persistMove({
      pokemonInstanceId: movingPokemon.instanceId,
      target: { placementKind: 'TEAM', boxNo: null, slotNo },
      successMessage: teamMoveMessage({
        nick: movingPokemon.nickname,
        occupant: occupant ? occupant.nickname : null,
        slotNo,
      }),
      focus: [`[data-slot="team-${slotNo}"]`],
    });
  };

  const sendToBox = (member: OwnedPokemonView) => {
    setChoose(null);
    if (member.teamSlot === null) return;
    const slot = member.teamSlot;
    if (blocksLastTeamMemberBoxMove({ sourceInTeam: true, teamSize: team.length, targetOccupied: false })) {
      sfx.play('error');
      say('O Time precisa manter pelo menos um Pokémon ativo.', true);
      pendingFocusRef.current = [`[data-slot="team-${slot}"]`];
      return;
    }
    const target = firstFreeBoxTarget(pokemon);
    void persistMove({
      pokemonInstanceId: member.instanceId,
      target,
      successMessage: teamSendMessage(member.nickname, target),
      focus: [`[data-slot="team-${slot}"]`],
    });
  };

  const openBring = (slot: number) => {
    setChoose(null);
    if (saving) return;
    listTopRef.current = consoleScreen()?.scrollTop ?? 0;
    setBringSlot(slot);
    setBoxQuery('');
    setView('bring');
  };

  const closeBring = () => {
    const slot = bringSlot;
    setView('list');
    setBringSlot(null);
    setBoxQuery('');
    if (slot !== null) pendingFocusRef.current = [`[data-slot="team-${slot}"]`];
  };

  const bring = async (candidate: OwnedPokemonView) => {
    const slot = bringSlot;
    if (slot === null) return;
    if (saving) {
      sfx.play('error');
      return;
    }
    sfx.play('select');
    // Slot ocupado = TROCAR COM DA BOX (o mesmo mover de antes: quem vem da Box entra no slot do membro).
    const occupant = teamBySlot.get(slot) ?? null;
    const done = await persistMove({
      pokemonInstanceId: candidate.instanceId,
      target: { placementKind: 'TEAM', boxNo: null, slotNo: slot },
      successMessage: occupant
        ? teamSwapMessage(candidate.nickname, occupant.nickname)
        : teamMoveMessage({ nick: candidate.nickname, occupant: null, slotNo: slot }),
      focus: [`[data-slot="team-${slot}"]`],
    });
    if (done) {
      // O pedido de cursor do salvar pode ter sido gasto no desenho da sub-tela: pede de novo para a lista.
      pendingFocusRef.current = [`[data-slot="team-${slot}"]`];
      setView('list');
      setBringSlot(null);
      setBoxQuery('');
    }
  };

  // Campo de busca: as letras são do campo. Esc volta à tecla BUSCAR; Enter leva o cursor ao primeiro Pokémon.
  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' && event.key !== 'Enter') return;
    event.preventDefault();
    const screen = consoleScreen();
    const first = sectionRef.current?.querySelector<HTMLElement>('.team-bring-list [data-cursor]');
    const target = event.key === 'Enter' && first ? first : searchKeyRef.current;
    if (screen && target) focusCursor(screen, target);
    else event.currentTarget.blur();
  };

  const sessionCopy =
    collection.status === 'authenticated'
      ? team.length > 0
        ? `${team.length} de 6 no Time · ${storage.length} na Box.`
        : 'Nenhum Pokémon está equipado no time ativo deste treinador.'
      : collection.status === 'loading' || playerPortalSession.status === 'loading'
        ? 'Sincronizando a formação oficial do treinador.'
        : 'O time oficial não está disponível nesta sessão.';

  // Na sub-tela da Box: o membro que sai (TROCAR COM DA BOX) ou nenhum (TRAZER DA BOX para um vazio).
  const replaced = view === 'bring' && bringSlot !== null ? (teamBySlot.get(bringSlot) ?? null) : null;
  const hintView = !ready ? 'state' : view === 'bring' ? 'bring' : movingPokemon ? 'move' : 'list';
  const hints = useMemo(() => consoleHints(...teamHints({ view: hintView, depth })), [hintView, depth]);
  const lcd =
    view === 'bring' && bringSlot !== null
      ? replaced
        ? { title: 'TROCAR COM DA BOX', text: `Escolha quem entra no lugar de ${replaced.nickname}.` }
        : { title: 'TRAZER DA BOX', text: `Escolha quem entra no slot ${bringSlot}.` }
      : movingPokemon
        ? { title: 'MOVER', text: `Escolha o novo slot de ${movingPokemon.nickname}.` }
        : { title: 'TIME', text: sessionCopy };
  useConsoleChrome({
    // 'TRAZER' / 'TROCAR' cabem na barra da tela de 320px (o LCD diz o resto).
    title: view === 'bring' ? (replaced ? 'TROCAR' : 'TRAZER') : movingPokemon ? 'MOVER PARA ONDE?' : 'TIME',
    hints,
    lcd,
    minis: ready ? { left: `TIME ${team.length}/6` } : {},
    ...(view === 'bring' ? { subview: 'bring' } : {}),
  });

  if (!ready) {
    return (
      <section className="team-screen is-state" aria-label="Time">
        <h1 className="cs-sr">Meu Time</h1>
        <TeamState
          plate={collection.status === 'loading' ? 'CARREGANDO TIME' : 'TIME INDISPONÍVEL'}
          line={sessionCopy}
        />
      </section>
    );
  }

  const feedback = organizingMessage ? (
    <div className={`team-feedback${organizingMessage.error ? ' is-error' : ''}`}>
      <p role="status">{organizingMessage.text}</p>
    </div>
  ) : (
    <p className="cs-sr" role="status" />
  );

  if (view === 'bring' && bringSlot !== null) {
    return (
      <section ref={sectionRef} className="team-screen is-bring" aria-label={replaced ? 'Trocar com da Box' : 'Trazer da Box'}>
        <h1 className="cs-sr">Meu Time</h1>
        {feedback}
        <p className="team-status">
          {replaced ? (
            <span>
              NO LUGAR DE <b>{replaced.nickname}</b>
            </span>
          ) : (
            <span>
              PARA O SLOT <b>{bringSlot}</b>
            </span>
          )}
          <span>
            <b>{visibleStorage.length}</b> NA BOX
          </span>
        </p>
        <div className="team-search">
          <button
            ref={searchKeyRef}
            type="button"
            className="team-search-key"
            data-cursor=""
            data-lcd="Buscar por apelido ou espécie."
            onClick={() => searchRef.current?.focus()}
          >
            BUSCAR
          </button>
          <input
            ref={searchRef}
            type="search"
            className="team-search-field"
            aria-label="Buscar por apelido ou espécie"
            value={boxQuery}
            onChange={(event) => setBoxQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Nome ou espécie"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        {visibleStorage.length === 0 ? (
          <p className="team-note">Nenhum Pokémon da Box corresponde à busca.</p>
        ) : (
          <div className="team-bring-list" data-cursor-cols="3" aria-busy={saving}>
            {visibleStorage.map((candidate) => (
              <button
                key={candidate.instanceId}
                type="button"
                className={`team-bring-card${candidate.shiny ? ' is-shiny' : ''}`}
                data-cursor=""
                data-sfx=""
                data-instance={candidate.instanceId}
                data-lcd-title={`${candidate.nickname.toUpperCase()} Nv${candidate.level}`}
                data-lcd={`${candidate.box} · slot ${candidate.storageSlot ?? '—'} → Time · slot ${bringSlot}`}
                aria-label={`Trazer ${candidate.nickname}, ${candidate.species}, nível ${candidate.level}, de ${candidate.box}`}
                aria-disabled={saving || undefined}
                onClick={() => void bring(candidate)}
              >
                <span className="team-bring-art" aria-hidden="true">
                  <TeamSprite pokemon={candidate} />
                </span>
                <span className="team-bring-name" aria-hidden="true">
                  {candidate.nickname}
                </span>
                <span className="team-bring-foot" aria-hidden="true">
                  <span>Nv{candidate.level}</span>
                  <span>
                    {candidate.boxNo === null ? '—' : `B${candidate.boxNo}`}·{candidate.storageSlot ?? '—'}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
        {/* Alvo do B na sub-tela: volta ao Time (só o leitor de tela o vê). */}
        <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={closeBring}>
          Voltar ao Time
        </button>
      </section>
    );
  }

  /** Um slot do Time: link para a ficha (A abre o menu), vazio (A traz da Box) ou, no modo mover, destino. */
  const teamSlot = (slot: number) => {
    const member = teamBySlot.get(slot) ?? null;
    if (movingPokemon) {
      const isSource = member?.instanceId === movingPokemon.instanceId;
      const label = isSource
        ? `${member?.nickname}, local atual. A cancela.`
        : member
          ? `Trocar com ${member.nickname}`
          : `Slot ${slot} vazio`;
      return (
        <li key={slot}>
          <button
            type="button"
            className={`team-mon${member ? '' : ' is-empty'}${isSource ? ' is-moving' : ''}${member?.fainted ? ' is-fainted' : ''}`}
            data-cursor=""
            data-sfx=""
            data-slot={`team-${slot}`}
            data-instance={member?.instanceId}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd={label}
            aria-label={label}
            aria-disabled={saving || undefined}
            onClick={() => moveTo(slot)}
          >
            {member ? <MonBody pokemon={member} slot={slot} /> : <EmptyBody slot={slot} />}
          </button>
        </li>
      );
    }
    if (!member) {
      return (
        <li key={slot}>
          <button
            type="button"
            className="team-mon is-empty"
            data-cursor=""
            data-slot={`team-${slot}`}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd="Vazio. A traz um Pokémon da Box."
            aria-label={`Slot ${slot} vazio`}
            onClick={(event) => onEmptyClick(event, slot)}
          >
            <EmptyBody slot={slot} />
          </button>
        </li>
      );
    }
    const lcd = teamSlotLcd({
      nickname: member.nickname,
      species: member.species,
      level: member.level,
      currentHp: member.currentHp,
      maxHp: member.maxHp,
      slotNo: slot,
    });
    return (
      <li key={slot}>
        <a
          className={`team-mon${member.fainted ? ' is-fainted' : ''}${member.shiny ? ' is-shiny' : ''}`}
          href={`/pokemon/${member.instanceId}`}
          data-cursor=""
          data-slot={`team-${slot}`}
          data-instance={member.instanceId}
          data-lcd-title={lcd.title}
          data-lcd={lcd.text}
          aria-label={`Abrir registro de ${member.nickname}, slot ${slot}, nível ${member.level}, HP ${member.currentHp} de ${member.maxHp ?? '—'}`}
          onClick={(event) => onMemberClick(event, slot)}
        >
          <MonBody pokemon={member} slot={slot} />
        </a>
      </li>
    );
  };

  const chooseMember = choose?.kind === 'member' ? (teamBySlot.get(choose.slot) ?? null) : null;

  return (
    <section ref={sectionRef} className={`team-screen${movingPokemon ? ' is-moving' : ''}`} aria-label="Time">
      <h1 className="cs-sr">Meu Time</h1>
      {feedback}
      <p className="team-status">
        <span>
          TIME <b>{team.length}/6</b>
        </span>
        <span>
          BOX <b>{storage.length}</b>
        </span>
      </p>
      {team.length === 0 ? (
        <p className="team-note">Nenhum Pokémon está equipado no time ativo deste treinador.</p>
      ) : null}
      <ul className="team-party" data-cursor-cols="1" aria-busy={saving}>
        {TEAM_SLOTS.map(teamSlot)}
      </ul>
      {movingPokemon ? (
        // Alvo do B no modo mover: cancela (só o leitor de tela o vê).
        <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={cancelMove}>
          Cancelar mover
        </button>
      ) : (
        <p className="team-after">
          <a className="team-link" href="/pokemon" data-cursor="" data-lcd="A Box com toda a coleção.">
            ABRIR A BOX <span aria-hidden="true">→</span>
          </a>
        </p>
      )}

      {choose ? (
        <div className="team-choose-dock">
          {choose.kind === 'member' && chooseMember ? (
            <ChooseMenu
              key={choose.n}
              title={chooseMember.nickname}
              options={teamMemberOptions({
                saving,
                lastMember: blocksLastTeamMemberBoxMove({
                  sourceInTeam: true,
                  teamSize: team.length,
                  targetOccupied: false,
                }),
                storageCount: storage.length,
                target: boxTarget,
              })}
              onPick={(id) => {
                if (id === 'RESUMO') openSummary(chooseMember);
                else if (id === 'MOVER') startMove(chooseMember);
                else if (id === 'TROCAR') openBring(choose.slot);
                else if (id === 'ENVIAR') sendToBox(chooseMember);
                else closeChoose(true);
              }}
              onCancel={() => closeChoose(true)}
            />
          ) : choose.kind === 'empty' ? (
            <ChooseMenu
              key={choose.n}
              title={`SLOT ${choose.slot}`}
              options={teamEmptyOptions({ saving, storageCount: storage.length })}
              onPick={(id) => {
                if (id === 'TRAZER') openBring(choose.slot);
                else closeChoose(true);
              }}
              onCancel={() => closeChoose(true)}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
