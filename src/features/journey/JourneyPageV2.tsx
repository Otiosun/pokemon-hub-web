import { type MouseEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints, type HintItem } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { plateClass } from '../../console/plateFont';
import { readScreenItem, rememberScreenItem } from '../../console/screenMemory';
import { StatusStrip, StripCount } from '../../console/screens/collection/StatusStrip';
import { JourneyBattle } from '../../console/screens/journey/JourneyBattle';
import { JourneyLicense, type JourneyRoute } from '../../console/screens/journey/JourneyLicense';
import {
  battleTypeLabel,
  displayValue,
  hasPokedexRecord,
  type JourneyAction,
  type JourneyTab,
  journeyActionIcon,
  journeyActions,
  journeyStrip,
  journeyTabs,
  locationLabel,
  missingTrainerCardLabel,
  professionLabel,
} from '../../console/screens/journey/journeyView';
import { SPECIES_TOTAL } from '../../console/screens/pokedex/speciesView';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import { useStickyHeads } from '../../console/useStickyHeads';
import type { PlayerPortalBrowserSessionState } from '../../player-api/playerPortalBrowserSession';
import { isAdvancedShowcaseActive } from '../../showcase/advancedShowcase';
import { useOwnedPokemonCollection } from '../collection/useOwnedPokemonCollection';
import { usePlayerPortalMoveChoices } from '../collection/usePlayerPortalMoveChoices';
import { usePlayerPortalPokedex } from '../pokedex/usePlayerPortalPokedex';
import { createJourneyProfileView } from './journeyProfilePreview';
import { ShareTrainerCardV2 } from './ShareTrainerCardV2';
import {
  getTrainerCardActionLabel,
  getTrainerCardEmissionReadiness,
  hasTrainerCardBeenEmitted,
  TRAINER_CARD_EMITTED_EVENT,
  type TrainerCardMissingField,
} from './trainerCardEmissionState';
import { usePlayerPortalBattle } from './usePlayerPortalBattle';
import { usePlayerPortalLocation } from './usePlayerPortalLocation';
import '../../console/screens/collection/owned-parts.css';
import '../../console/screens/journey/journey-screen.css';

const MAX_PROFILE_IMAGE_BYTES = 8 * 1024 * 1024;
type ProfileImageSlot = 'cover' | 'avatar';

const profileImagePreviewUrls: Record<ProfileImageSlot, string | null> = {
  cover: null,
  avatar: null,
};

function useImagePreview(slot: ProfileImageSlot) {
  const [url, setUrl] = useState<string | null>(() => profileImagePreviewUrls[slot]);
  const [error, setError] = useState<string | null>(null);

  const select = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Escolha um arquivo de imagem.');
      return;
    }
    if (file.size > MAX_PROFILE_IMAGE_BYTES) {
      setError('Use uma imagem de até 8 MB.');
      return;
    }

    const previousUrl = profileImagePreviewUrls[slot];
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    const nextUrl = URL.createObjectURL(file);
    profileImagePreviewUrls[slot] = nextUrl;
    setUrl(nextUrl);
    setError(null);
  };

  return { url, error, select };
}

/** Memória da tela (Ruling 1): a página da licença aberta e o item que abriu outra tela (o cursor volta a ele). */
const SCREEN = 'journey';
const ITEM_MEMORY = 'journey-item';
const LCD = { title: 'JORNADA', text: 'Seu Trainer Card, insígnias e benefícios.' };
const BATTLE_HINTS = consoleHints(['B', 'voltar']);

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

function isJourneyRoute(route: string | null): boolean {
  if (!route) return false;
  return route.split(/[?#]/)[0]?.replace(/\/$/, '') === '/jornada';
}

/** Item do cursor pela marca `data-item` (ação ou parceiro). */
function itemByKey(root: HTMLElement | null, key: string): HTMLElement | null {
  if (!root) return null;
  for (const el of root.querySelectorAll<HTMLElement>('[data-item][data-cursor]')) {
    if (el.dataset.item === key) return el;
  }
  return null;
}

function readInitialTab(): JourneyTab {
  const remembered = readScreenItem(SCREEN);
  return remembered === 'SOBRE' || remembered === 'REGISTRO' ? remembered : 'CARD';
}

/** Uma linha da coluna de ações (protótipo `.row-links`): ícone local, placa, detalhe em DotGothic 15 e a seta. */
function ActionBody({ action }: { action: JourneyAction }) {
  return (
    <>
      <span className="journey-action-art" aria-hidden="true">
        <img src={journeyActionIcon(action.id)} alt="" width={64} height={64} decoding="async" />
      </span>
      <span className="journey-action-main">
        <b className={`journey-action-plate ${plateClass(action.plate)}`}>{action.plate}</b>
        <small className="journey-action-detail">{action.detail}</small>
      </span>
      <span className="journey-action-go" aria-hidden="true">
        ▶
      </span>
    </>
  );
}

/**
 * A Jornada como tela inicial do console (protótipo SCREENS.journey): a faixa com o nível (ou o estado da sessão),
 * a licença do treinador com três páginas (CARD · SOBRE · REGISTRO) e a coluna de ações — golpe pendente, batalha
 * ativa, Trainer Card, Bolsa e Benefícios. A batalha abre como sub-tela (cresce da linha, B encolhe de volta).
 * Mesmos hooks, cálculos e permissões de antes; o editor de perfil volta como sub-tela na Task 5.
 */
export function JourneyPageV2({
  playerPortalSession,
}: {
  playerPortalSession: PlayerPortalBrowserSessionState;
}) {
  const authoritativeProfile =
    playerPortalSession.status === 'authenticated' ? playerPortalSession.profile : null;
  const showcase = isAdvancedShowcaseActive();
  const locationState = usePlayerPortalLocation();
  const battleState = usePlayerPortalBattle();
  const ownedPokemonState = useOwnedPokemonCollection();
  const moveChoices = usePlayerPortalMoveChoices();
  const pokedexState = usePlayerPortalPokedex();
  const profile = createJourneyProfileView(
    authoritativeProfile,
    showcase
      ? undefined
      : {
          currentLocation:
            locationState.status === 'authenticated' ? locationLabel(locationState.location) : null,
          ownedPokemonCount:
            ownedPokemonState.status === 'authenticated' ? ownedPokemonState.pokemon.length : null,
          registeredSpeciesCount:
            pokedexState.status === 'authenticated'
              ? pokedexState.pokedex.filter((entry) =>
                  hasPokedexRecord(entry.seenCount, entry.caughtCount),
                ).length
              : null,
        },
  );
  const cover = useImagePreview('cover');
  const avatar = useImagePreview('avatar');
  // O editor de perfil volta na Task 5 como sub-tela; o cartão Zhoulia sem foto já pede a edição por aqui.
  const [, setEditing] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);
  const isZhoulia = profile.originRegion?.trim().toLowerCase() === 'zhoulia';
  const [hasEmittedTrainerCard, setHasEmittedTrainerCard] = useState(() =>
    isZhoulia ? hasTrainerCardBeenEmitted(profile.trainerId) : false,
  );
  const [trainerCardError, setTrainerCardError] = useState<string | null>(null);
  const imageError = cover.error ?? avatar.error;
  const canEditCustomization = playerPortalSession.status === 'authenticated';
  const canEditCover = showcase || canEditCustomization;
  const canEditAvatar =
    showcase || canEditCustomization || (isZhoulia && Boolean(profile.publicVerificationId));
  const canEditProfileImages = canEditCover || canEditAvatar;
  const canEditProfile = canEditCustomization || canEditProfileImages;
  const trainerCardReadiness = isZhoulia
    ? getTrainerCardEmissionReadiness(profile, avatar.url)
    : { ready: true, missing: [] as TrainerCardMissingField[] };
  const trainerCardActionLabel = getTrainerCardActionLabel({
    isZhoulia,
    hasEmitted: hasEmittedTrainerCard,
  });
  const hasPersonalDetails =
    profile.personal.age !== null ||
    profile.personal.height !== null ||
    profile.personal.appearance !== null ||
    profile.personal.bio !== null;
  const currentLocationDisplay =
    locationState.status === 'loading' && playerPortalSession.status === 'authenticated'
      ? 'Carregando…'
      : displayValue(profile.currentLocation, 'Não disponível');
  const pendingMoveChoices =
    moveChoices.state.status === 'authenticated' ? moveChoices.state.choices : [];
  const firstPendingMove = pendingMoveChoices[0] ?? null;
  const battle = battleState.status === 'authenticated' ? battleState.battle : null;

  useEffect(() => {
    if (!isZhoulia || !profile.trainerId) return;
    const onEmitted = (event: Event) => {
      const detail = (event as CustomEvent<{ trainerId?: string }>).detail;
      if (detail?.trainerId === profile.trainerId) setHasEmittedTrainerCard(true);
    };
    window.addEventListener(TRAINER_CARD_EMITTED_EVENT, onEmitted);
    return () => window.removeEventListener(TRAINER_CARD_EMITTED_EVENT, onEmitted);
  }, [isZhoulia, profile.trainerId]);

  const openTrainerCard = () => {
    setTrainerCardError(null);
    if (isZhoulia && !trainerCardReadiness.ready) {
      const missing = trainerCardReadiness.missing.map(missingTrainerCardLabel).join(', ');
      setTrainerCardError(`Complete o registro antes de emitir: ${missing}.`);
      if (trainerCardReadiness.missing.includes('photo')) setEditing(true);
      return;
    }
    setShowShareCard(true);
  };

  // ================= a tela do console =================
  const route = useConsoleRoute();
  const depth = useConsoleDepth();
  const sectionRef = useRef<HTMLElement>(null);
  const tabs = journeyTabs(hasPersonalDetails);
  const [tabChoice, setTabChoice] = useState<JourneyTab>(readInitialTab);
  const tab = tabs.includes(tabChoice) ? tabChoice : 'CARD';
  const [onTab, setOnTab] = useState(false);
  const [battleOpen, setBattleOpen] = useState(false);
  const view: 'home' | 'battle' = battleOpen && battle ? 'battle' : 'home';
  // A rolagem quando a batalha abriu: volta junto com o cursor (a sub-tela abre no topo).
  const homeTopRef = useRef(0);
  const returningRef = useRef<string | null>(null);
  const enteredRef = useRef(false);

  const actions = journeyActions({
    cardLabel: profile.publicVerificationId ? trainerCardActionLabel : null,
    isZhoulia,
    canEditProfile,
    pending: firstPendingMove
      ? {
          count: pendingMoveChoices.length,
          pokemon: firstPendingMove.pokemonDisplayName,
          move: firstPendingMove.moveDisplayName,
          instanceId: firstPendingMove.pokemonInstanceId,
          blocked: moveChoices.state.status === 'authenticated' && moveChoices.state.blockedByBattle,
        }
      : null,
    battle: battle ? { turn: battle.turnNumber, type: battle.battleType } : null,
    // o EDITAR PERFIL só é desenhado a partir da Task 5 (a sub-tela de edição)
  }).filter((action) => action.id !== 'edit');

  const strip = journeyStrip(playerPortalSession.status, authoritativeProfile?.trainerLevel ?? null);
  const cardError = imageError ?? trainerCardError;
  const stripMessage = cardError ?? strip.message ?? '';

  const chooseTab = (next: JourneyTab, focus: boolean) => {
    setTabChoice(next);
    rememberScreenItem(SCREEN, next);
    if (!focus) return;
    requestAnimationFrame(() => {
      const screen = consoleScreen();
      const el = sectionRef.current?.querySelector<HTMLElement>(`[data-journey-tab="${next}"]`);
      if (screen && el) focusCursor(screen, el);
    });
  };

  // Entrando na Jornada (ou voltando da ficha, da Bolsa, dos Benefícios): o cursor volta ao item que abriu a outra
  // tela (um quadro depois: a casca volta a tela ao topo e recomeça o cursor no efeito da troca de rota).
  const onJourneyRoute = isJourneyRoute(route);
  useEffect(() => {
    if (!onJourneyRoute) {
      enteredRef.current = false;
      return;
    }
    if (enteredRef.current) return;
    const frame = requestAnimationFrame(() => {
      enteredRef.current = true;
      const key = readScreenItem(ITEM_MEMORY);
      const screen = consoleScreen();
      const el = key ? itemByKey(sectionRef.current, key) : null;
      if (screen && el) focusCursor(screen, el);
    });
    return () => cancelAnimationFrame(frame);
  }, [onJourneyRoute]);

  // Troca entre a Jornada e a batalha, antes da pintura: a batalha abre no topo com o cursor na caixa do Rotom; a
  // volta devolve a rolagem, o cursor à linha BATALHA ATIVA e diz à casca até onde a tela encolhe.
  const previousViewRef = useRef(view);
  useLayoutEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    const screen = consoleScreen();
    if (!screen) return;
    if (view === 'battle') {
      screen.scrollTop = 0;
      const talk = sectionRef.current?.querySelector<HTMLElement>('.journey-battle [data-cursor]');
      if (talk) focusCursor(screen, talk, { scroll: false });
      else screen.focus({ preventScroll: true });
      return;
    }
    screen.scrollTop = homeTopRef.current;
    const key = returningRef.current ?? 'battle';
    returningRef.current = null;
    const row = itemByKey(sectionRef.current, key);
    if (!row) {
      requestAnimationFrame(() => shrinkTo(null));
      return;
    }
    focusCursor(screen, row);
    requestAnimationFrame(() => shrinkTo(row.getBoundingClientRect()));
  }, [view]);

  // A batalha acabou com a sub-tela aberta (o motor consulta a cada 10 s): a tela volta à Jornada.
  useEffect(() => {
    if (battleOpen && battleState.status !== 'loading' && !battle) setBattleOpen(false);
  }, [battleOpen, battleState.status, battle]);

  const openBattle = (anchor: HTMLElement) => {
    homeTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(ITEM_MEMORY, 'battle');
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setBattleOpen(true);
  };

  const closeBattle = () => {
    returningRef.current = 'battle';
    screenTransition.request({ kind: 'shrink' }, Date.now());
    setBattleOpen(false);
  };

  // O cartão fecha: o cursor volta ao botão que o abriu.
  const closeShareCard = () => {
    setShowShareCard(false);
    requestAnimationFrame(() => {
      const screen = consoleScreen();
      const el = itemByKey(sectionRef.current, 'card');
      if (screen && el) focusCursor(screen, el);
    });
  };

  const onAction = (action: JourneyAction, event: MouseEvent<HTMLElement>) => {
    rememberScreenItem(ITEM_MEMORY, action.id);
    if (action.id === 'battle') openBattle(event.currentTarget);
    else if (action.id === 'card') openTrainerCard();
  };

  const onPartner = () => rememberScreenItem(ITEM_MEMORY, 'partner');

  const nested = depth > 0;
  const hints = useMemo(() => {
    if (view === 'battle') return BATTLE_HINTS;
    const back: HintItem = nested ? ['B', 'voltar'] : ['START', 'menu'];
    return onTab
      ? consoleHints(['◀ ▶', 'aba'], ['✚', 'escolher'], back)
      : consoleHints(['✚', 'escolher'], ['A', 'abrir'], back);
  }, [view, onTab, nested]);
  const battleLcd = battle
    ? { title: 'BATALHA', text: `TURNO ${battle.turnNumber} · ${battleTypeLabel(battle.battleType)}` }
    : LCD;
  const moreBelow = useScreenMore(sectionRef, `${view}|${tab}|${actions.length}|${stripMessage}`);
  useStickyHeads(sectionRef, `${view}|${stripMessage}`);
  useConsoleChrome({
    title: view === 'battle' ? 'BATALHA' : 'JORNADA',
    green: 'JORNADA',
    hints,
    lcd: view === 'battle' ? battleLcd : LCD,
    minis: authoritativeProfile
      ? {
          left: `${profile.registeredSpeciesCount ?? '---'}/${SPECIES_TOTAL}`,
          right: `Nv${authoritativeProfile.trainerLevel}`,
        }
      : {},
    more: moreBelow,
    ...(view === 'battle' ? { subview: 'battle' } : {}),
  });

  const routes: JourneyRoute[] | null =
    locationState.status === 'authenticated'
      ? locationState.location.connections.map((connection) => ({
          id: connection.connectionId,
          name: connection.destinationDisplayName,
          available: connection.available,
        }))
      : null;

  return (
    <section
      ref={sectionRef}
      className={`journey-screen${view === 'battle' ? ' is-battle' : ''}`}
      aria-label="Jornada"
    >
      {/* Uma só região do leitor de tela, fora dos ramos: o recado da faixa (erro do cartão ou estado da sessão). */}
      <p className="cs-sr" role="status">
        {stripMessage}
      </p>
      {view === 'battle' && battle ? (
        <>
          <JourneyBattle battle={battle} />
          {/* Alvo do B na batalha: encolhe de volta à linha BATALHA ATIVA (só o leitor de tela o vê). */}
          <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={closeBattle}>
            Voltar à Jornada
          </button>
        </>
      ) : (
        <>
          {/* a faixa abre a tela; na tela larga ela fica no alto da coluna de ações, ao lado da licença */}
          <div className="journey-layout">
            <StatusStrip
              kind="journey"
              message={stripMessage}
              error={Boolean(cardError)}
              counters={<StripCount label={strip.label} value={strip.value} />}
            />
            <JourneyLicense
              profile={profile}
              tabs={tabs}
              tab={tab}
              onTab={chooseTab}
              coverUrl={cover.url}
              avatarUrl={avatar.url}
              profession={professionLabel(authoritativeProfile?.profession)}
              authenticated={playerPortalSession.status === 'authenticated'}
              locationDisplay={currentLocationDisplay}
              routes={routes}
              onPartner={onPartner}
              onTabFocus={setOnTab}
            />
            <nav className="journey-actions" aria-label="Ações da Jornada">
              <ul data-cursor-cols="1">
                {actions.map((action) => (
                  <li key={action.id}>
                    {action.href ? (
                      <a
                        className={`journey-action is-${action.id}${action.attention ? ' is-attention' : ''}`}
                        href={action.href}
                        data-hub-parent={action.parent}
                        data-cursor=""
                        data-item={action.id}
                        data-lcd-title={action.plate}
                        data-lcd={action.detail}
                        onClick={(event) => onAction(action, event)}
                      >
                        <ActionBody action={action} />
                      </a>
                    ) : (
                      <button
                        type="button"
                        className={`journey-action is-${action.id}`}
                        data-cursor=""
                        data-item={action.id}
                        data-lcd-title={action.plate}
                        data-lcd={action.detail}
                        onClick={(event) => onAction(action, event)}
                      >
                        <ActionBody action={action} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </>
      )}

      {showShareCard ? (
        <ShareTrainerCardV2
          profile={profile}
          coverUrl={cover.url}
          avatarUrl={avatar.url}
          onClose={closeShareCard}
        />
      ) : null}
    </section>
  );
}
