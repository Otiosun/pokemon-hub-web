import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createActionLatch } from '../../console/actionLatch';
import { ChooseMenu } from '../../console/ChooseMenu';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { RotomDialog } from '../../console/RotomDialog';
import { readScreenItem, readScreenScroll, rememberScreenItem, rememberScreenScroll } from '../../console/screenMemory';
import { OwnedSprite } from '../../console/screens/collection/OwnedSprite';
import { StatusStrip, StripCount, StripLink } from '../../console/screens/collection/StatusStrip';
import { TeamEmptyBody, TeamMonBody } from '../../console/screens/team/TeamMon';
import {
  firstFreeBoxTarget,
  teamEmptyOptions,
  teamHints,
  teamMemberLabel,
  teamMemberOptions,
  teamMoveMessage,
  teamSendMessage,
  teamSlotLcd,
  teamSwapMessage,
} from '../../console/screens/team/teamView';
import { sfx } from '../../console/sfx';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import { measureStickyHeads, useStickyHeads } from '../../console/useStickyHeads';
import { useWideScreen } from '../../console/useWideScreen';
import type { PlayerPortalBrowserSessionState } from '../../player-api/playerPortalBrowserSession';
import {
  movePlayerPortalPokemon,
  type PlayerPortalRosterPlacement,
} from '../../player-api/playerPortalRosterClient';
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
/** Quanto tempo o lugar onde o Pokémon chegou fica marcado (o pouso dura 0,36s; sem movimento, a borda teal). */
const LANDED_MS = 1500;
/** A rolagem da tela é gravada só depois que ela para (P3). */
const SCROLL_SAVE_MS = 150;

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
  // `n` sobe a cada recado: o mesmo recado repetido é limpo e reposto na região do leitor de tela (sayAgain, E10).
  const [organizingMessage, setOrganizingMessage] = useState<{ text: string; error: boolean; n: number } | null>(
    null,
  );
  // O que a região do leitor de tela diz (o recado, ou a contagem da busca do TRAZER/TROCAR).
  const [srText, setSrText] = useState('');
  const [boxQuery, setBoxQuery] = useState('');
  // Onde o Pokémon acabou de chegar (e de onde saiu o da troca): pousa em 3 degraus (M4).
  const [landed, setLanded] = useState<{ keys: readonly string[]; n: number } | null>(null);
  // Trava de mover/trazer/enviar (C5): A + clique + Enter no mesmo tick fazem uma requisição só.
  const [latch] = useState(createActionLatch);
  // Tela larga ou estreita (só o booleano): o título do mover encurta na estreita (A11).
  const wide = useWideScreen();
  // A contagem da busca do TRAZER/TROCAR, lida depois que a busca assenta (X5).
  const [announced, setAnnounced] = useState('');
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

  // O cursor vai para onde a última ação pediu (um item já desenhado, ou um seletor do próximo desenho) — antes da
  // pintura (G8): o cursor e a rolagem chegam no mesmo quadro do desenho novo.
  useLayoutEffect(() => {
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
    if (!target?.isConnected) return;
    // a faixa com recado acabou de aparecer (ou mudar de tamanho): a folga dos presos é medida agora, antes do
    // scrollIntoView — o Pokémon escolhido ou o que pousou nunca para embaixo da faixa (F2)
    measureStickyHeads(sectionRef.current);
    focusCursor(screen, target);
  });

  // Grava a rolagem de #console-screen (um quadro por vez), só na lista e depois da restauração.
  useEffect(() => {
    const screen = consoleScreen();
    if (!screen) return;
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (recordingRef.current && !quietRef.current) rememberScreenScroll(SCREEN, screen.scrollTop);
      }, SCROLL_SAVE_MS);
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      screen.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!landed) return;
    const timer = window.setTimeout(() => setLanded(null), LANDED_MS);
    return () => window.clearTimeout(timer);
  }, [landed]);
  const land = (keys: readonly string[]) => setLanded((current) => ({ keys, n: (current?.n ?? 0) + 1 }));
  // Cada pouso alterna o nome da animação (is-landed-0/1): pousos seguidos repetem (D6).
  const landedClass = (key: string) =>
    landed?.keys.includes(key) ? ` is-landed is-landed-${landed.n % 2}` : '';

  // Volta da ficha: a rolagem e o cursor voltam ao membro aberto e a ficha encolhe até a linha dele. Entrando
  // pela primeira vez, o cursor começa no 1º membro (A8). Um quadro depois: a casca volta a tela ao topo no efeito
  // da troca de rota.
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
        const first =
          sectionRef.current?.querySelector<HTMLElement>('.team-party [data-instance]') ??
          sectionRef.current?.querySelector<HTMLElement>('.team-party [data-cursor]');
        if (first) focusCursor(screen, first, { scroll: false });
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

  const say = (text: string, error = false) =>
    setOrganizingMessage((current) => ({ text, error, n: (current?.n ?? 0) + 1 }));

  const persistMove = async ({
    pokemonInstanceId,
    target,
    successMessage,
    focus,
    landing = [],
  }: {
    pokemonInstanceId: string;
    target: PlayerPortalRosterPlacement;
    successMessage: string;
    focus: readonly string[];
    /** Os slots que pousam no sucesso (o destino e, na troca, a origem). */
    landing?: readonly string[];
  }): Promise<boolean> => {
    if (organizingStatus === 'saving') return false;
    if (!latch.enter()) return false;
    setOrganizingStatus('saving');
    say('Salvando formação oficial…');

    try {
      const result = await movePlayerPortalPokemon({ pokemonInstanceId, target });
      if (result.status === 'unauthenticated') {
        sfx.play('error');
        say('Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.', true);
        // o cursor volta para o slot (também no erro, C4)
        pendingFocusRef.current = focus;
        return false;
      }
      collection.replacePokemon(result.pokemon);
      setMovingId('');
      say(successMessage);
      pendingFocusRef.current = focus;
      if (landing.length > 0) land(landing);
      return true;
    } catch {
      sfx.play('error');
      say('Não foi possível alterar a formação agora.', true);
      pendingFocusRef.current = focus;
      return false;
    } finally {
      latch.leave();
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
    if (latch.busy) {
      sfx.play('error');
      return;
    }
    const occupant = teamBySlot.get(slotNo) ?? null;
    const from = movingPokemon.teamSlot;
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
      landing: [`team-${slotNo}`, ...(occupant && from !== null ? [`team-${from}`] : [])],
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
    // trava ocupada: o menu já tocou o som desta escolha, não toca outro (K9)
    if (latch.busy) return;
    const target = firstFreeBoxTarget(pokemon);
    // o select já tocou no menu (ChooseMenu toca na escolha): um som por ação (D5)
    void persistMove({
      pokemonInstanceId: member.instanceId,
      target,
      successMessage: teamSendMessage(member.nickname, target),
      // sem pouso: o slot fica vazio, nada chegou nele (D6)
      focus: [`[data-slot="team-${slot}"]`],
    });
  };

  const openBring = (slot: number) => {
    setChoose(null);
    if (saving) return;
    listTopRef.current = consoleScreen()?.scrollTop ?? 0;
    // o recado da lista não segue para a sub-tela (lá a faixa diz para onde vai quem vier da Box)
    setOrganizingMessage(null);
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
    if (saving || latch.busy) {
      sfx.play('error');
      return;
    }
    sfx.play('select');
    // Slot ocupado = TROCAR COM A BOX (o mesmo mover de antes: quem vem da Box entra no slot do membro).
    const occupant = teamBySlot.get(slot) ?? null;
    const done = await persistMove({
      pokemonInstanceId: candidate.instanceId,
      target: { placementKind: 'TEAM', boxNo: null, slotNo: slot },
      successMessage: occupant
        ? teamSwapMessage(candidate.nickname, occupant.nickname)
        : teamMoveMessage({ nick: candidate.nickname, occupant: null, slotNo: slot }),
      focus: [`[data-slot="team-${slot}"]`],
      landing: [`team-${slot}`],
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

  // Na sub-tela da Box: o membro que sai (TROCAR COM A BOX) ou nenhum (TRAZER DA BOX para um vazio).
  const replaced = view === 'bring' && bringSlot !== null ? (teamBySlot.get(bringSlot) ?? null) : null;
  const hintView = !ready
    ? 'state'
    : choose
      ? 'choose'
      : view === 'bring'
        ? 'bring'
        : movingPokemon
          ? 'move'
          : 'list';
  const hints = useMemo(() => consoleHints(...teamHints({ view: hintView, depth })), [hintView, depth]);
  const lcd =
    view === 'bring' && bringSlot !== null
      ? replaced
        ? { title: 'TROCAR COM A BOX', text: `Escolha quem entra no lugar de ${replaced.nickname}.` }
        : { title: 'TRAZER DA BOX', text: `Escolha quem entra no slot ${bringSlot}.` }
      : movingPokemon
        ? { title: 'MOVER', text: `Escolha o novo slot de ${movingPokemon.nickname}.` }
        : { title: 'TIME', text: sessionCopy };
  const moreBelow = useScreenMore(sectionRef, `${view}|${ready}|${team.length}|${movingId}`);
  useStickyHeads(sectionRef, `${view}|${ready}|${organizingMessage ? 1 : 0}`);
  useConsoleChrome({
    // ▼ "tem mais embaixo" na barra de dicas (E1); com o menu aberto, sai
    more: moreBelow && !choose,
    // 'TRAZER' / 'TROCAR' / 'PARA ONDE?' cabem na barra da tela estreita (o LCD diz o resto, A11).
    title:
      view === 'bring'
        ? replaced
          ? 'TROCAR'
          : 'TRAZER'
        : movingPokemon
          ? wide
            ? 'MOVER PARA ONDE?'
            : 'PARA ONDE?'
          : 'TIME',
    // a telinha verde diz onde estou: o Time (A3)
    green: 'TIME',
    hints,
    lcd,
    minis: ready ? { left: `TIME ${team.length}/6` } : {},
    ...(view === 'bring' ? { subview: 'bring' } : {}),
  });

  // TRAZER/TROCAR: o leitor de tela ouve "N na Box" depois que a busca assenta (X5).
  const countText = ready && view === 'bring' ? `${visibleStorage.length} na Box` : '';
  useEffect(() => {
    if (!countText) return;
    const timer = window.setTimeout(() => setAnnounced(countText), 400);
    return () => window.clearTimeout(timer);
  }, [countText]);
  // Um recado repetido (o mesmo bloqueio duas vezes) é limpo e reposto: o leitor de tela lê de novo (sayAgain).
  const srMessage = organizingMessage?.text ?? '';
  const srAgain = organizingMessage?.n ?? 0;
  const srCount = view === 'bring' ? announced : '';
  // biome-ignore lint/correctness/useExhaustiveDependencies: srAgain é o gatilho do recado repetido
  useEffect(() => {
    setSrText('');
    const frame = requestAnimationFrame(() => setSrText(srMessage || srCount));
    return () => cancelAnimationFrame(frame);
  }, [srMessage, srCount, srAgain]);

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

  // A faixa de recado (M3, F1): a mesma superfície da Box, de altura fixa, parada e com recado (vermelha no erro e
  // no bloqueio, A9); o texto inteiro vai à região do leitor de tela (D4). `aside` (ABRIR A BOX) fica ao lado nos
  // dois estados, como o VER TIME da Box.
  const strip = (counters: ReactNode, aside: ReactNode = null) => (
    <StatusStrip
      kind="team"
      message={organizingMessage?.text ?? ''}
      error={organizingMessage?.error ?? false}
      counters={counters}
      aside={aside}
      // o menu do pé (5 opções) para logo abaixo da faixa: nunca corta o ABRIR A BOX (G4)
      dockCeiling
    />
  );

  /** O slot ou membro que abriu o menu fica marcado enquanto o menu está aberto (M6). */
  const choosingClass = (slot: number) => (choose?.slot === slot ? ' is-choosing' : '');

  if (view === 'bring' && bringSlot !== null) {
    return (
      <section ref={sectionRef} className="team-screen is-bring" aria-label={replaced ? 'Trocar com a Box' : 'Trazer da Box'}>
        <h1 className="cs-sr">Meu Time</h1>
        {/* Uma só região do leitor de tela (D4): o recado, ou a contagem da busca depois que ela assenta (X5). */}
        <p className="cs-sr" role="status">
          {srText}
        </p>
        {strip(
          <>
            {replaced ? (
              // placa curta + a frase em DotGothic (A5)
              <span>
                <span className="team-status-plate">TROCAR</span>{' '}
                <span className="team-status-phrase">
                  no lugar de <b>{replaced.nickname}</b>
                </span>
              </span>
            ) : (
              <span>
                PARA O SLOT <b>{bringSlot}</b>
              </span>
            )}
            <StripCount label="NA BOX" value={visibleStorage.length} end />
          </>,
        )}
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
            placeholder={wide ? 'Nome ou espécie' : 'Nome'}
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        {visibleStorage.length === 0 ? (
          <p className="team-note">Nenhum Pokémon da Box corresponde à busca.</p>
        ) : (
          <div className="mon-cards" data-cursor-cols="3" aria-busy={saving}>
            {visibleStorage.map((candidate) => (
              <button
                key={candidate.instanceId}
                type="button"
                className={`mon-card${candidate.shiny ? ' is-shiny' : ''}`}
                data-cursor=""
                data-sfx=""
                data-instance={candidate.instanceId}
                data-lcd-title={`${candidate.nickname.toUpperCase()} Nv${candidate.level}`}
                data-lcd={`${candidate.box} · slot ${candidate.storageSlot ?? '—'} → Time · slot ${bringSlot}`}
                aria-label={`${replaced ? `Trocar ${replaced.nickname} por` : 'Trazer'} ${candidate.nickname}, ${candidate.species}, nível ${candidate.level}, da ${candidate.box}${candidate.shiny ? ', brilhante' : ''}${candidate.fainted ? ', caído' : ''}`}
                aria-disabled={saving || undefined}
                onClick={() => void bring(candidate)}
              >
                <span className="mon-card-top" aria-hidden="true">
                  <span>#{candidate.dex === null ? '---' : String(candidate.dex).padStart(3, '0')}</span>
                  {candidate.shiny ? <span className="mon-card-shiny">✦</span> : null}
                </span>
                <span className="mon-card-art" aria-hidden="true">
                  <OwnedSprite pokemon={candidate} />
                </span>
                <span className="mon-card-name" aria-hidden="true">
                  {candidate.nickname}
                </span>
                <span className="mon-card-foot" aria-hidden="true">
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
    const key = `team-${slot}`;
    if (movingPokemon) {
      const isSource = member?.instanceId === movingPokemon.instanceId;
      const label = isSource
        ? `${member?.nickname}, local atual; escolha de novo para cancelar.`
        : member
          ? `Trocar com ${member.nickname}`
          : `Slot ${slot} vazio`;
      return (
        <li key={slot}>
          <button
            type="button"
            className={`team-mon${member ? '' : ' is-empty'}${isSource ? ' is-moving' : ''}${member?.fainted ? ' is-fainted' : ''}${member?.shiny ? ' is-shiny' : ''}${landedClass(key)}`}
            data-cursor=""
            data-sfx=""
            data-slot={key}
            data-instance={member?.instanceId}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd={label}
            aria-label={
              isSource
                ? `${teamMemberLabel(member as OwnedPokemonView, slot)}, local atual; escolha de novo para cancelar.`
                : member
                  ? `Trocar com ${teamMemberLabel(member, slot)}`
                  : `Slot ${slot} do Time vazio`
            }
            aria-disabled={saving || undefined}
            onClick={() => moveTo(slot)}
          >
            {member ? <TeamMonBody pokemon={member} slot={slot} /> : <TeamEmptyBody slot={slot} target />}
          </button>
        </li>
      );
    }
    if (!member) {
      return (
        <li key={slot}>
          <button
            type="button"
            className={`team-mon is-empty${choosingClass(slot)}${landedClass(key)}`}
            data-cursor=""
            data-slot={key}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd="Vazio. A traz um Pokémon da Box."
            aria-label={`Opções do slot ${slot} do Time, vazio`}
            aria-haspopup="dialog"
            onClick={(event) => onEmptyClick(event, slot)}
          >
            <TeamEmptyBody slot={slot} />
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
          className={`team-mon${member.fainted ? ' is-fainted' : ''}${member.shiny ? ' is-shiny' : ''}${choosingClass(slot)}${landedClass(key)}`}
          href={`/pokemon/${member.instanceId}`}
          data-cursor=""
          data-slot={key}
          data-instance={member.instanceId}
          data-lcd-title={lcd.title}
          data-lcd={lcd.text}
          aria-label={`Opções de ${teamMemberLabel(member, slot)}`}
          aria-haspopup="dialog"
          onClick={(event) => onMemberClick(event, slot)}
        >
          <TeamMonBody pokemon={member} slot={slot} />
        </a>
      </li>
    );
  };

  const chooseMember = choose?.kind === 'member' ? (teamBySlot.get(choose.slot) ?? null) : null;

  return (
    <section ref={sectionRef} className={`team-screen${movingPokemon ? ' is-moving' : ''}`} aria-label="Time">
      <h1 className="cs-sr">Meu Time</h1>
      <p className="cs-sr" role="status">
        {srText}
      </p>
      {strip(
        <StripCount label="TIME" value={`${team.length}/6`} />,
        // o ABRIR A BOX mora na faixa, como o VER TIME da Box (F1); some só no mover
        movingPokemon ? null : (
          // com recado, na tela estreita ou baixa, vira ícone de 44px com o nome para o leitor de tela (G1)
          <StripLink className="team-link" href="/pokemon" lcd="A Box com toda a coleção.">
            ABRIR A BOX
          </StripLink>
        ),
      )}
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
      ) : null}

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
              // opção bloqueada (o último membro, a Box vazia): o motivo também na faixa, em tom de erro (A9)
              onBlocked={(option) => {
                if (option.hint) say(option.hint, true);
              }}
              onCancel={() => closeChoose(true)}
            />
          ) : choose.kind === 'empty' ? (
            <ChooseMenu
              key={choose.n}
              title={`Slot ${choose.slot} vazio`}
              options={teamEmptyOptions({ saving, storageCount: storage.length })}
              onPick={(id) => {
                if (id === 'TRAZER') openBring(choose.slot);
                else closeChoose(true);
              }}
              onBlocked={(option) => {
                if (option.hint) say(option.hint, true);
              }}
              onCancel={() => closeChoose(true)}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
