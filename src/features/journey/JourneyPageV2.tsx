import { type MouseEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createActionLatch } from '../../console/actionLatch';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints, type HintItem } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { plateClass } from '../../console/plateFont';
import { readScreenItem, rememberScreenItem } from '../../console/screenMemory';
import { StatusStrip, StripCount } from '../../console/screens/collection/StatusStrip';
import { JourneyBattle } from '../../console/screens/journey/JourneyBattle';
import { JourneyEdit, type JourneyEditDialog } from '../../console/screens/journey/JourneyEdit';
import { JourneyLicense, type JourneyRoute } from '../../console/screens/journey/JourneyLicense';
import {
  battleTypeLabel,
  displayValue,
  hasPokedexRecord,
  type JourneyAction,
  type JourneyTab,
  journeyActionIcon,
  journeyActions,
  journeyMessages,
  journeyStrip,
  journeyTabs,
  locationLabel,
  missingTrainerCardLabel,
  professionLabel,
} from '../../console/screens/journey/journeyView';
import {
  customizationDraft,
  customizationFromDraft,
  draftChanged,
  type ProfileCustomizationDraft,
  profileRows,
} from '../../console/screens/journey/profileDraft';
import { SPECIES_TOTAL } from '../../console/screens/pokedex/speciesView';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import { useStickyHeads } from '../../console/useStickyHeads';
import {
  type PlayerPortalBrowserSessionState,
  publishPlayerPortalProfileUpdate,
} from '../../player-api/playerPortalBrowserSession';
import { DEFAULT_PLAYER_PORTAL_PROFILE_CUSTOMIZATION } from '../../player-api/playerPortalClient';
import { updatePlayerPortalProfileCustomization } from '../../player-api/playerPortalProfileCustomizationClient';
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
const EDIT_LCD = { title: 'PERFIL', text: 'Título, cor, foto e dados pessoais.' };
const EDIT_HINTS = consoleHints(['✚', 'escolher'], ['A', 'mudar'], ['B', 'voltar']);
const CHOOSE_HINTS = consoleHints(['▲▼', 'escolher'], ['A', 'confirmar'], ['B', 'voltar']);
const CONFIRM_HINTS = consoleHints(['✚', 'escolher'], ['A', 'confirmar'], ['B', 'não']);
// digitando, as letras escrevem: no computador Enter/Esc, no celular os botões A e B da tela
const TEXT_HINTS = consoleHints(
  ['A', 'ok', 'touch'],
  ['B', 'sai do campo', 'touch'],
  ['Enter', 'ok', 'desk'],
  ['Esc', 'sai do campo', 'desk'],
  ['B', 'voltar', 'desk'],
);
// o Trainer Card aberto: com o cursor no BAIXAR PNG do Zhoulia, A baixa; B fecha sempre
const CARD_READY_HINTS = consoleHints(['A', 'baixar'], ['B', 'fechar']);
const CARD_HINTS = consoleHints(['B', 'fechar']);
const SAVED_NOTICE = 'Perfil salvo.';
const NOTICE_MS = 4000;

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
  const currentCustomization =
    authoritativeProfile?.profileCustomization ?? DEFAULT_PLAYER_PORTAL_PROFILE_CUSTOMIZATION;
  const [editing, setEditing] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileCustomizationDraft>(() =>
    customizationDraft(currentCustomization),
  );
  const [profileSaveStatus, setProfileSaveStatus] = useState<'idle' | 'saving'>('idle');
  const [profileEditError, setProfileEditError] = useState<string | null>(null);
  // A, clique e Enter no SIM do "Salvar o perfil?" no mesmo tick: uma gravação só (trava por ref, não por estado).
  const [saveLatch] = useState(createActionLatch);
  // "Perfil salvo." na faixa e no leitor de tela depois de gravar (Decisão 10).
  const [notice, setNotice] = useState<string | null>(null);
  // o aviso sai da faixa depois de uns segundos (fica na região do leitor de tela até a próxima ação)
  const [noticeFresh, setNoticeFresh] = useState(false);
  useEffect(() => {
    if (!notice) return;
    setNoticeFresh(true);
    const timer = window.setTimeout(() => setNoticeFresh(false), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const [showShareCard, setShowShareCard] = useState(false);
  // O perfil do cartão é fixado ao abrir: a Jornada redesenha (dicas, cursor) e monta um perfil novo a cada vez, e o
  // cartão Zhoulia emitiria de novo a cada perfil novo.
  const [shareProfile, setShareProfile] = useState(profile);
  // o cursor está no BAIXAR PNG do Zhoulia (a dica "A baixar" aparece só aí)
  const [cursorOnDownload, setCursorOnDownload] = useState(false);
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

  const beginProfileEditing = () => {
    setProfileDraft(customizationDraft(currentCustomization));
    setProfileEditError(null);
    setNotice(null);
    setEditing(true);
  };

  const cancelProfileEditing = () => {
    if (profileSaveStatus === 'saving' || saveLatch.busy) return;
    setProfileDraft(customizationDraft(currentCustomization));
    setProfileEditError(null);
    leaveEdit();
  };

  // A idade é conferida antes da pergunta (erro na faixa, sem diálogo) e de novo na gravação.
  const checkProfileDraft = () => {
    if (customizationFromDraft(profileDraft)) {
      setProfileEditError(null);
      return true;
    }
    setProfileEditError('Use uma idade inteira entre 1 e 150, ou deixe o campo vazio.');
    return false;
  };

  const saveProfileCustomization = async () => {
    const customization = customizationFromDraft(profileDraft);
    if (!customization) {
      setProfileEditError('Use uma idade inteira entre 1 e 150, ou deixe o campo vazio.');
      return;
    }
    if (!saveLatch.enter()) return;

    setProfileSaveStatus('saving');
    setProfileEditError(null);
    try {
      const result = await updatePlayerPortalProfileCustomization(customization);
      if (result.status !== 'authenticated') {
        setProfileEditError('Abra novamente o Hub pelo WhatsApp para salvar o perfil.');
        return;
      }
      publishPlayerPortalProfileUpdate(result.profile);
      setTrainerCardError(null);
      setNotice(SAVED_NOTICE);
      leaveEdit();
    } catch {
      setProfileEditError('Não foi possível salvar a personalização agora.');
    } finally {
      setProfileSaveStatus('idle');
      saveLatch.leave();
    }
  };

  const openTrainerCard = () => {
    setTrainerCardError(null);
    setNotice(null);
    if (isZhoulia && !trainerCardReadiness.ready) {
      const missing = trainerCardReadiness.missing.map(missingTrainerCardLabel).join(', ');
      setTrainerCardError(`Complete o registro antes de emitir: ${missing}.`);
      // como antes: falta a foto, a edição do perfil abre (aqui, a sub-tela PERFIL)
      if (trainerCardReadiness.missing.includes('photo') && canEditProfile) {
        editOpenerRef.current = 'card';
        openEdit(itemByKey(sectionRef.current, 'card'));
      }
      return;
    }
    setShareProfile(profile);
    setShowShareCard(true);
  };

  // As dicas seguem o cursor dentro do cartão: "A baixar" só com ele no BAIXAR PNG (no FECHAR e no ×, A fecha).
  useEffect(() => {
    if (!showShareCard) {
      setCursorOnDownload(false);
      return;
    }
    const read = () =>
      setCursorOnDownload(
        document.activeElement instanceof HTMLElement &&
          document.activeElement.classList.contains('journey-zhoulia-card-download'),
      );
    // o foco que sai sem chegar a outro item (o botão some) é lido um quadro depois
    const later = () => requestAnimationFrame(read);
    read();
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', later);
    return () => {
      document.removeEventListener('focusin', read);
      document.removeEventListener('focusout', later);
    };
  }, [showShareCard]);

  // ================= a tela do console =================
  const route = useConsoleRoute();
  const depth = useConsoleDepth();
  const sectionRef = useRef<HTMLElement>(null);
  const tabs = journeyTabs(hasPersonalDetails);
  const [tabChoice, setTabChoice] = useState<JourneyTab>(readInitialTab);
  const tab = tabs.includes(tabChoice) ? tabChoice : 'CARD';
  const [onTab, setOnTab] = useState(false);
  const [battleOpen, setBattleOpen] = useState(false);
  const view: 'home' | 'battle' | 'edit' =
    editing && canEditProfile ? 'edit' : battleOpen && battle ? 'battle' : 'home';
  // O diálogo aberto na sub-tela PERFIL (as dicas mudam com ele).
  const [editDialog, setEditDialog] = useState<JourneyEditDialog>(null);
  // A rolagem quando a sub-tela abriu: volta junto com o cursor (a sub-tela abre no topo).
  const homeTopRef = useRef(0);
  const returningRef = useRef<string | null>(null);
  // Quem abriu a edição (a linha EDITAR PERFIL ou o Trainer Card sem foto): o cursor volta a ele.
  const editOpenerRef = useRef<'edit' | 'card'>('edit');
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
  });

  const strip = journeyStrip(playerPortalSession.status, authoritativeProfile?.trainerLevel ?? null);
  const cardError = imageError ?? trainerCardError;
  // Na edição, o erro de gravar vem antes; na licença, "Perfil salvo." cede a qualquer erro.
  const stripError = view === 'edit' ? (profileEditError ?? cardError) : cardError;
  const messages = journeyMessages({
    error: stripError,
    session: strip.message,
    notice,
    noticeFresh,
    editing: view === 'edit',
  });
  const stripMessage = messages.strip;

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
    if (view === 'battle' || view === 'edit') {
      screen.scrollTop = 0;
      // a batalha começa na fala do Rotom; a edição, na primeira linha
      const first = sectionRef.current?.querySelector<HTMLElement>(
        view === 'battle' ? '.journey-battle [data-cursor]' : '.journey-edit-rows [data-cursor]',
      );
      // a batalha cabe no alto; a primeira linha da edição pode estar abaixo da prévia (tela baixa): rola até ela
      if (first) focusCursor(screen, first, { scroll: view === 'edit' });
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

  // A sub-tela PERFIL cresce da linha que a abriu (EDITAR PERFIL ou o Trainer Card sem foto).
  function openEdit(anchor: HTMLElement | null) {
    homeTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(ITEM_MEMORY, editOpenerRef.current);
    if (anchor)
      screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    beginProfileEditing();
  }

  function leaveEdit() {
    returningRef.current = editOpenerRef.current;
    screenTransition.request({ kind: 'shrink' }, Date.now());
    setEditDialog(null);
    setEditing(false);
  }

  // O cartão fecha: o cursor volta ao botão que o abriu.
  const closeShareCard = () => {
    setShowShareCard(false);
    requestAnimationFrame(() => {
      const screen = consoleScreen();
      const el = itemByKey(sectionRef.current, 'card');
      if (screen && el) focusCursor(screen, el, { scroll: false });
    });
  };

  const onAction = (action: JourneyAction, event: MouseEvent<HTMLElement>) => {
    // a próxima ação tira o aviso "Perfil salvo."
    setNotice(null);
    rememberScreenItem(ITEM_MEMORY, action.id);
    if (action.id === 'battle') openBattle(event.currentTarget);
    else if (action.id === 'card') openTrainerCard();
    else if (action.id === 'edit') {
      editOpenerRef.current = 'edit';
      openEdit(event.currentTarget);
    }
  };

  const onPartner = () => rememberScreenItem(ITEM_MEMORY, 'partner');

  const nested = depth > 0;
  const hints = useMemo(() => {
    if (showShareCard) return cursorOnDownload ? CARD_READY_HINTS : CARD_HINTS;
    if (view === 'battle') return BATTLE_HINTS;
    if (view === 'edit') {
      if (editDialog === 'text') return TEXT_HINTS;
      if (editDialog === 'choose') return CHOOSE_HINTS;
      if (editDialog === 'confirm') return CONFIRM_HINTS;
      return EDIT_HINTS;
    }
    const back: HintItem = nested ? ['B', 'voltar'] : ['START', 'menu'];
    return onTab
      ? consoleHints(['◀ ▶', 'aba'], ['✚', 'escolher'], back)
      : consoleHints(['✚', 'escolher'], ['A', 'abrir'], back);
  }, [view, onTab, nested, editDialog, showShareCard, cursorOnDownload]);
  const battleLcd = battle
    ? { title: 'BATALHA', text: `TURNO ${battle.turnNumber} · ${battleTypeLabel(battle.battleType)}` }
    : LCD;
  const moreBelow = useScreenMore(sectionRef, `${view}|${tab}|${actions.length}|${stripMessage}|${editDialog}`);
  useStickyHeads(sectionRef, `${view}|${stripMessage}`);
  useConsoleChrome({
    title: view === 'battle' ? 'BATALHA' : view === 'edit' ? 'PERFIL' : 'JORNADA',
    green: 'JORNADA',
    hints,
    lcd: view === 'battle' ? battleLcd : view === 'edit' ? EDIT_LCD : LCD,
    minis: authoritativeProfile
      ? {
          left: `${profile.registeredSpeciesCount ?? '---'}/${SPECIES_TOTAL}`,
          right: `Nv${authoritativeProfile.trainerLevel}`,
        }
      : {},
    // com um diálogo aberto o ▼ sai (ele fala da tela, não do diálogo)
    more: moreBelow && editDialog === null && !showShareCard,
    ...(view === 'battle' ? { subview: 'battle' } : view === 'edit' ? { subview: 'edit' } : {}),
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
      className={`journey-screen${view === 'battle' ? ' is-battle' : view === 'edit' ? ' is-edit' : ''}`}
      aria-label="Jornada"
    >
      {/* Uma só região do leitor de tela, fora dos ramos: o recado da faixa (erro, "Perfil salvo." ou a sessão). */}
      <p className="cs-sr" role="status">
        {messages.status}
      </p>
      {view === 'battle' && battle ? (
        <>
          <JourneyBattle battle={battle} />
          {/* Alvo do B na batalha: encolhe de volta à linha BATALHA ATIVA (só o leitor de tela o vê). */}
          <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={closeBattle}>
            Voltar à Jornada
          </button>
        </>
      ) : view === 'edit' ? (
        <JourneyEdit
          strip={
            <StatusStrip
              kind="journey"
              message={stripMessage}
              error={Boolean(stripError)}
              counters={<StripCount label={strip.label} value={strip.value} />}
            />
          }
          rows={profileRows({ canEditCustomization, canEditCover, canEditAvatar })}
          draft={profileDraft}
          onDraft={(next) => {
            // mudou o rascunho: o erro da tentativa anterior sai da faixa
            setProfileDraft(next);
            setProfileEditError(null);
          }}
          trainerName={profile.trainerName}
          previewTitle={
            profileDraft.title.trim() ||
            (authoritativeProfile
              ? `Treinador · Nv. ${authoritativeProfile.trainerLevel}`
              : profile.trainerTitle)
          }
          coverUrl={cover.url}
          avatarUrl={avatar.url}
          onCover={cover.select}
          onAvatar={avatar.select}
          canSave={canEditCustomization}
          saving={profileSaveStatus === 'saving'}
          changed={draftChanged(profileDraft, customizationDraft(currentCustomization))}
          onCheck={checkProfileDraft}
          onSave={() => void saveProfileCustomization()}
          onDiscard={cancelProfileEditing}
          onBack={cancelProfileEditing}
          onDialog={setEditDialog}
        />
      ) : (
        <>
          {/* a faixa abre a tela; na tela larga ela fica no alto da coluna de ações, ao lado da licença */}
          <div className="journey-layout">
            <StatusStrip
              kind="journey"
              message={stripMessage}
              error={Boolean(stripError)}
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
          profile={shareProfile}
          coverUrl={cover.url}
          avatarUrl={avatar.url}
          onClose={closeShareCard}
        />
      ) : null}
    </section>
  );
}
