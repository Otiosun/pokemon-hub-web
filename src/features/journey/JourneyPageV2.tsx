import {
  type MouseEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createActionLatch } from '../../console/actionLatch';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints, type HintItem } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { PlateText } from '../../console/PlateText';
import { plateClass } from '../../console/plateFont';
import {
  readScreenItem,
  rememberScreenItem,
  rememberTrainerLevel,
} from '../../console/screenMemory';
import { StatusStrip, StripCount } from '../../console/screens/collection/StatusStrip';
import { JourneyBattle } from '../../console/screens/journey/JourneyBattle';
import { JourneyEdit, type JourneyEditDialog } from '../../console/screens/journey/JourneyEdit';
import { JourneyLicense, type JourneyRoute } from '../../console/screens/journey/JourneyLicense';
import type { JourneyCounter } from '../../console/screens/journey/journeyView';
import {
  battleTypeLabel,
  displayValue,
  entryCursorExpired,
  entryCursorUpgrade,
  hasPokedexRecord,
  type JourneyAction,
  type JourneyTab,
  journeyActionIcon,
  journeyActions,
  journeyMessages,
  journeyStrip,
  journeySummary,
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
import { useStripWhole } from '../../console/screens/journey/stripWhole';
import { SPECIES_TOTAL } from '../../console/screens/pokedex/speciesView';
import { sfx } from '../../console/sfx';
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
import { type PlayerPortalBattleState, usePlayerPortalBattle } from './usePlayerPortalBattle';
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
// um símbolo só no PERFIL (R9): as linhas e o menu de cor são grades (◀ ▶ também andam), então ✚ em todo o fluxo; os
// menus de uma coluna da etapa 3 (Box, Time, ficha) continuam com ▲▼
const CHOOSE_HINTS = consoleHints(['✚', 'escolher'], ['A', 'confirmar'], ['B', 'voltar']);
const CONFIRM_HINTS = consoleHints(['✚', 'escolher'], ['A', 'confirmar'], ['B', 'não']);
// digitando, as letras escrevem (G14): com o campo em foco, no computador Enter/Esc, no celular os botões A e B da tela
const TEXT_HINTS = consoleHints(
  ['A', 'ok', 'touch'],
  ['B', 'sai do campo', 'touch'],
  ['Enter', 'ok', 'desk'],
  ['Esc', 'sai do campo', 'desk'],
);
// o cursor nos botões OK / VOLTAR da entrada de texto
const TEXT_BUTTON_HINTS = consoleHints(['A', 'ok'], ['B', 'voltar']);
// o Trainer Card aberto (G5): a dica do A segue o cursor (baixar, tentar de novo); no × só "B fechar" (o A e o B
// fazem o mesmo ali, R5); na ficha em texto, ▲ volta ao cartão — também no celular, onde o direcional sai da barra
// (r3): o ▲ vai como dica do celular e do computador; B fecha sempre
const CARD_HINTS: Record<CardCursor, ReturnType<typeof consoleHints>> = {
  download: consoleHints(['A', 'baixar'], ['B', 'fechar']),
  close: consoleHints(['B', 'fechar']),
  retry: consoleHints(['A', 'tentar de novo'], ['B', 'fechar']),
  facts: consoleHints(['▲', 'cartão', 'touch'], ['▲', 'cartão', 'desk'], ['B', 'fechar']),
  none: consoleHints(['B', 'fechar']),
};
/** Onde está o cursor dentro do Trainer Card. */
type CardCursor = 'download' | 'close' | 'retry' | 'facts' | 'none';
const SAVED_NOTICE = 'Perfil salvo.';
const AGE_ERROR = 'Use uma idade inteira entre 1 e 150, ou deixe o campo vazio.';
/** A batalha acabou com a sub-tela aberta (G13): o recado da volta, por uns segundos. */
const BATTLE_OVER = 'A batalha terminou.';
const NOTICE_MS = 4000;
/** r5 E10: a rolagem que tira da faixa o recado preso (px). */
const NOTICE_SCROLL_PX = 24;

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

/** Onde o cursor começa sem memória (G2): a linha-resumo à vista, a ação com atenção, ou a aba aberta. */
function firstCursor(root: HTMLElement | null): HTMLElement | null {
  if (!root) return null;
  const visible = (el: HTMLElement | null) => (el && el.getClientRects().length > 0 ? el : null);
  return (
    visible(root.querySelector<HTMLElement>('.journey-summary[data-cursor]')) ??
    visible(root.querySelector<HTMLElement>('.journey-action.is-attention[data-cursor]')) ??
    visible(root.querySelector<HTMLElement>('.journey-action.is-battle[data-cursor]')) ??
    root.querySelector<HTMLElement>('.journey-tab[data-cursor]')
  );
}

function readInitialTab(): JourneyTab {
  const remembered = readScreenItem(SCREEN);
  return remembered === 'SOBRE' || remembered === 'REGISTRO' ? remembered : 'CARD';
}

/**
 * A consulta da batalha (o hook do motor, intocado) só existe com sessão (G18): sem sessão, nada de consulta a cada
 * 10 s nem 404 em série. O resultado sobe para a Jornada só quando muda (a Jornada não redesenha a cada consulta).
 */
function BattleWatch({ onState }: { onState(state: PlayerPortalBattleState): void }) {
  const state = usePlayerPortalBattle();
  const lastRef = useRef('');
  useEffect(() => {
    const key = JSON.stringify(state);
    if (key === lastRef.current) return;
    lastRef.current = key;
    onState(state);
  }, [state, onState]);
  return null;
}

/** O ✔ de pixel do "Perfil salvo." (G12): 8 × 8, na cor do filete da faixa. */
function PixelCheck() {
  return (
    <svg
      className="journey-check"
      viewBox="0 0 8 8"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <path d="M6 1h2v2H7v1H6v1H5v1H4v1H2V6H1V5H0V3h2v1h1v1h1V4h1V3h1z" />
    </svg>
  );
}

/** Ícone de pixel de cada contador (8 × 8, 2px por pixel): a insígnia dourada e a Poké Bola das espécies. */
function CounterIcon({ label }: { label: string }) {
  if (label === 'INSÍGNIAS')
    return (
      <svg
        className="journey-count-icon is-badge"
        viewBox="0 0 8 8"
        aria-hidden="true"
        focusable="false"
        shapeRendering="crispEdges"
      >
        <path className="icon-line" d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z" />
        <path className="icon-fill" d="M2 1h4v1h1v4H6v1H2V6H1V2h1z" />
        <path className="icon-shine" d="M2 2h2v1H3v1H2z" />
      </svg>
    );
  if (label === 'ESPÉCIES')
    return (
      <svg
        className="journey-count-icon is-ball"
        viewBox="0 0 8 8"
        aria-hidden="true"
        focusable="false"
        shapeRendering="crispEdges"
      >
        <path className="icon-line" d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z" />
        <path className="icon-top" d="M2 1h4v1h1v2H1V2h1z" />
        <path className="icon-bottom" d="M1 5h6v1H6v1H2V6H1z" />
        <path className="icon-line" d="M0 3h8v2H0z" />
        <path className="icon-bottom" d="M3 3h2v2H3z" />
      </svg>
    );
  return null;
}

/**
 * Os contadores da faixa fina (G1): NV · INSÍGNIAS x/8 · ESPÉCIES numa linha só, em todos os tamanhos. Na tela
 * estreita o nome do contador sai da vista (fica para o leitor de tela) e o ícone de pixel diz o que é.
 */
function JourneyCounters({ counters }: { counters: readonly JourneyCounter[] }) {
  return (
    <>
      {counters.map((counter) => (
        <StripCount
          key={counter.label}
          label={
            <>
              <CounterIcon label={counter.label} />
              <span
                className={
                  counter.label === 'NV' ? 'journey-count-label is-short' : 'journey-count-label'
                }
              >
                <PlateText text={counter.label} />
              </span>
            </>
          }
          value={counter.value}
        />
      ))}
    </>
  );
}

/** O corpo da linha-resumo: a placa da ação, o resumo e a seta (G2). */
function SummaryBody({ plate, text }: { plate: string; text: string }) {
  return (
    <>
      <b className="journey-summary-plate">
        <PlateText text={plate} />
      </b>
      <span className="journey-summary-text">{text}</span>
      <span className="journey-summary-go" aria-hidden="true">
        ▶
      </span>
    </>
  );
}

/** Uma linha da coluna de ações (protótipo `.row-links`): ícone local, placa, detalhe em DotGothic 15 e a seta. */
function ActionBody({ action }: { action: JourneyAction }) {
  return (
    <>
      <span className="journey-action-art" aria-hidden="true">
        <img src={journeyActionIcon(action.id)} alt="" width={64} height={64} decoding="async" />
      </span>
      <span className="journey-action-main">
        <b className={`journey-action-plate ${plateClass(action.plate)}`}>
          <PlateText text={action.plate} />
        </b>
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
  // o nível lido da sessão vai aos minis do LCD das outras telas (G8: o conhecido, nunca "Nv--")
  const knownLevel = authoritativeProfile?.trainerLevel ?? null;
  useEffect(() => {
    if (knownLevel !== null) rememberTrainerLevel(knownLevel);
  }, [knownLevel]);
  const showcase = isAdvancedShowcaseActive();
  const locationState = usePlayerPortalLocation();
  const [battleState, setBattleState] = useState<PlayerPortalBattleState>({ status: 'loading' });
  const onBattleState = useCallback((next: PlayerPortalBattleState) => setBattleState(next), []);
  const watchBattle = playerPortalSession.status === 'authenticated';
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
  // o título da prévia quando o rascunho não tem título: o padrão do motor (journeyProfilePreview), pedido sem o
  // título gravado — importado, não copiado (B18)
  const defaultTitle = authoritativeProfile
    ? createJourneyProfileView({
        ...authoritativeProfile,
        profileCustomization: { ...currentCustomization, title: null },
      }).trainerTitle
    : profile.trainerTitle;
  const [editing, setEditing] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileCustomizationDraft>(() =>
    customizationDraft(currentCustomization),
  );
  const [profileSaveStatus, setProfileSaveStatus] = useState<'idle' | 'saving'>('idle');
  const [profileEditError, setProfileEditError] = useState<string | null>(null);
  // a idade recusada (A10): o erro fica no cartão IDADE (e inteiro no leitor de tela), não na faixa
  const [ageInvalid, setAgeInvalid] = useState(false);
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
  // r5 E10: o recado preso no alto também sai quando a tela rola (o status do leitor de tela continua até a próxima
  // ação). A rolagem do próprio retorno à licença (o cursor voltando ao PERFIL) não conta: arma depois de 400 ms.
  useEffect(() => {
    if (!noticeFresh) return;
    const screen = document.getElementById('console-screen');
    if (!screen) return;
    let start: number | null = null;
    const arm = window.setTimeout(() => {
      start = screen.scrollTop;
    }, 400);
    const onScroll = () => {
      if (start !== null && Math.abs(screen.scrollTop - start) > NOTICE_SCROLL_PX)
        setNoticeFresh(false);
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(arm);
      screen.removeEventListener('scroll', onScroll);
    };
  }, [noticeFresh]);
  const [showShareCard, setShowShareCard] = useState(false);
  // O perfil do cartão é fixado ao abrir: a Jornada redesenha (dicas, cursor) e monta um perfil novo a cada vez, e o
  // cartão Zhoulia emitiria de novo a cada perfil novo.
  const [shareProfile, setShareProfile] = useState(profile);
  // onde está o cursor dentro do Trainer Card (a dica do A acompanha: baixar, fechar, tentar de novo)
  const [cardCursor, setCardCursor] = useState<CardCursor>('none');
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
    setAgeInvalid(false);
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
      setAgeInvalid(false);
      return true;
    }
    setAgeInvalid(true);
    return false;
  };

  const saveProfileCustomization = async () => {
    const customization = customizationFromDraft(profileDraft);
    if (!customization) {
      setAgeInvalid(true);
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
      // gravou: o som de confirmação e o ✔ na faixa (G12)
      sfx.play('select');
      setNotice(SAVED_NOTICE);
      leaveEdit();
    } catch {
      setProfileEditError('Não foi possível salvar a personalização agora.');
    } finally {
      setProfileSaveStatus('idle');
      saveLatch.leave();
    }
  };

  const openTrainerCard = (anchor: HTMLElement | null) => {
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
    // o cartão cresce do botão que o abriu (G5) e encolhe de volta a ele
    if (anchor)
      screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setShowShareCard(true);
  };

  // O ▼ das dicas com o cartão aberto: a moldura rola (a ficha em texto começa na tela seguinte, R5)
  const [cardMore, setCardMore] = useState(false);
  useEffect(() => {
    if (!showShareCard) {
      setCardMore(false);
      return;
    }
    const frame = document.querySelector<HTMLElement>('#console-screen > .cs-card-frame');
    if (!frame) return;
    let tick = 0;
    const check = () => setCardMore(frame.scrollTop + frame.clientHeight < frame.scrollHeight - 8);
    const schedule = () => {
      cancelAnimationFrame(tick);
      tick = requestAnimationFrame(check);
    };
    check();
    frame.addEventListener('scroll', schedule, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(frame);
    const dialog = frame.querySelector('dialog');
    if (dialog) observer?.observe(dialog);
    return () => {
      cancelAnimationFrame(tick);
      frame.removeEventListener('scroll', schedule);
      observer?.disconnect();
    };
  }, [showShareCard]);

  // As dicas seguem o cursor dentro do cartão (G5): "A baixar" no BAIXAR PNG, "A tentar de novo" no TENTAR
  // NOVAMENTE, "▲ cartão" na ficha em texto, só "B fechar" no ×; B fecha sempre.
  useEffect(() => {
    if (!showShareCard) {
      setCardCursor('none');
      return;
    }
    const read = () => {
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !active.closest('.cs-card-frame')) {
        setCardCursor('none');
        return;
      }
      if (active.classList.contains('journey-zhoulia-card-download')) setCardCursor('download');
      else if (active.hasAttribute('data-card-retry')) setCardCursor('retry');
      else if (active.hasAttribute('data-card-facts')) setCardCursor('facts');
      else if (active.hasAttribute('data-cursor')) setCardCursor('close');
      else setCardCursor('none');
    };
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
  // O cursor que a entrada pôs na aba (nada pedia atenção ainda): se a ação com atenção chegar depois, ele vai a ela.
  const autoCursorRef = useRef<HTMLElement | null>(null);
  // O portal já respondeu sem nada pedir atenção: a entrada não espera mais (M3; atualizado num efeito, C46).
  const entryExpiredRef = useRef(false);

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
          blocked:
            moveChoices.state.status === 'authenticated' && moveChoices.state.blockedByBattle,
        }
      : null,
    battle: battle ? { turn: battle.turnNumber, type: battle.battleType } : null,
  });

  const earnedBadges = profile.badges.filter((badge) => badge.earned).length;
  const strip = journeyStrip(playerPortalSession.status, {
    level: authoritativeProfile?.trainerLevel ?? null,
    badges:
      profile.badges.length > 0 ? { earned: earnedBadges, total: profile.badges.length } : null,
    species: profile.registeredSpeciesCount,
  });
  const summary = journeySummary(actions);
  const cardError = imageError ?? trainerCardError;
  // Na edição, o erro de gravar vem antes; na licença, "Perfil salvo." cede a qualquer erro.
  const stripError = view === 'edit' ? (profileEditError ?? cardError) : cardError;
  const messages = journeyMessages({
    error: stripError,
    session:
      strip.message && strip.status
        ? { plate: strip.message.plate, short: strip.message.short, status: strip.status }
        : null,
    notice,
    noticeFresh,
    editing: view === 'edit',
  });
  // com a placa, a frase curta não quebra no meio: ela cabe ao lado da placa ou desce inteira (R2; só o visual —
  // a faixa é aria-hidden, o leitor de tela ouve o status inteiro)
  const stripMessage = messages.plate ? messages.strip.replace(/ /g, '\u00a0') : messages.strip;
  // a região do leitor de tela: a idade recusada é dita inteira (o cartão IDADE tem a frase curta, A10)
  const statusText =
    view === 'edit' && ageInvalid
      ? AGE_ERROR
      : view === 'battle' && battle && !messages.status
        ? `Batalha ativa: turno ${battle.turnNumber}, ${battleTypeLabel(battle.battleType)}.`
        : messages.status;
  // erro novo (gravação, imagem, cartão): o som de erro e a faixa pisca (G12)
  const [blinkKey, setBlinkKey] = useState(0);
  const lastErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (stripError && stripError !== lastErrorRef.current) {
      sfx.play('error');
      setBlinkKey((n) => n + 1);
    }
    lastErrorRef.current = stripError;
  }, [stripError]);
  // "Perfil salvo." leva o ✔ de pixel; o recado sem sessão leva a placa (PlateText) antes da frase (R2)
  const stripLead =
    stripMessage === SAVED_NOTICE ? (
      <PixelCheck />
    ) : messages.plate ? (
      <>
        <b className="journey-strip-plate">
          <PlateText text={messages.plate} />
        </b>{' '}
      </>
    ) : undefined;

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
    let frame = 0;
    const place = () => {
      enteredRef.current = true;
      const key = readScreenItem(ITEM_MEMORY);
      // lida uma vez: a próxima entrada sem nada aberto começa onde o G2 manda, não num item de antes (B16)
      rememberScreenItem(ITEM_MEMORY, null);
      const screen = consoleScreen();
      const remembered = key ? itemByKey(sectionRef.current, key) : null;
      // sem memória, o cursor começa à vista (G2): na linha-resumo (celular) ou na ação que pede atenção; sem
      // nada pedindo atenção, na aba aberta da licença
      const el = remembered ?? firstCursor(sectionRef.current);
      autoCursorRef.current =
        !remembered && !entryExpiredRef.current && el?.classList.contains('journey-tab')
          ? el
          : null;
      if (screen && el) focusCursor(screen, el);
    };
    // Abrindo pela tela-título, a Jornada carrega embaixo dela, inerte: o cursor só entra quando ela liga (e só se
    // ninguém já levou o cursor a outro lugar).
    const inert = sectionRef.current?.closest<HTMLElement>('[inert]') ?? null;
    if (!inert) {
      frame = requestAnimationFrame(place);
      return () => cancelAnimationFrame(frame);
    }
    const observer = new MutationObserver(() => {
      if (inert.hasAttribute('inert')) return;
      observer.disconnect();
      frame = requestAnimationFrame(() => {
        const active = document.activeElement;
        if (!active || active === document.body || active === consoleScreen()) place();
        else enteredRef.current = true;
      });
    });
    observer.observe(inert, { attributes: true, attributeFilter: ['inert'] });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [onJourneyRoute]);

  // Corrida antiga (code-r1): os pedidos do portal (escolhas de golpe, batalha) respondem depois da entrada. Se o
  // cursor ainda está na aba onde a entrada o pôs, ele vai à ação com atenção que acabou de aparecer.
  const attentionKey = `${firstPendingMove?.pokemonInstanceId ?? ''}|${battle ? 'battle' : ''}`;
  // Escolhas e batalha responderam e nada pede atenção: o cursor da entrada vira um cursor qualquer (M3).
  const entryExpired = entryCursorExpired({
    moves: moveChoices.state.status,
    battle: battleState.status,
    attention: attentionKey !== '|',
  });
  // o desenho fica puro (C46): o ref muda no efeito, antes do quadro em que a entrada põe o cursor
  useEffect(() => {
    entryExpiredRef.current = entryExpired;
    if (entryExpired) autoCursorRef.current = null;
  }, [entryExpired]);
  useEffect(() => {
    if (attentionKey === '|' || !autoCursorRef.current) return;
    const frame = requestAnimationFrame(() => {
      const placed = autoCursorRef.current;
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const next = entryCursorUpgrade({ placed, active, better: firstCursor(sectionRef.current) });
      autoCursorRef.current = null;
      const screen = consoleScreen();
      if (screen && next) focusCursor(screen, next);
    });
    return () => cancelAnimationFrame(frame);
  }, [attentionKey]);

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
      // quem abriu não existe mais (a batalha terminou): o cursor vai à primeira ação, nunca ao vazio
      const first = firstCursor(sectionRef.current);
      if (first) focusCursor(screen, first);
      requestAnimationFrame(() => shrinkTo(null));
      return;
    }
    focusCursor(screen, row);
    requestAnimationFrame(() => shrinkTo(row.getBoundingClientRect()));
  }, [view]);

  // A batalha acabou com a sub-tela aberta (o motor consulta a cada 10 s): a tela volta à Jornada com o recado
  // "A batalha terminou." e o cursor na primeira ação (a linha BATALHA ATIVA não existe mais, G13).
  useEffect(() => {
    if (battleOpen && battleState.status !== 'loading' && !battle) {
      // encolhe como o B (R6): a tela não corta seco
      screenTransition.request({ kind: 'shrink' }, Date.now());
      setBattleOpen(false);
      setNotice(BATTLE_OVER);
    }
  }, [battleOpen, battleState.status, battle]);

  // quem abriu a batalha (a linha BATALHA ATIVA ou a linha-resumo): o cursor volta a ela
  const battleOpenerRef = useRef<'battle' | 'summary'>('battle');
  const openBattle = (anchor: HTMLElement, opener: 'battle' | 'summary' = 'battle') => {
    battleOpenerRef.current = opener;
    homeTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(ITEM_MEMORY, opener);
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setBattleOpen(true);
  };

  const closeBattle = () => {
    returningRef.current = battleOpenerRef.current;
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

  // O cartão fecha: o cursor volta ao botão que o abriu pelo useConsoleDialog da moldura (uma volta só, B24); aqui só
  // a peça do encolher volta ao botão do cartão (ou some, se ele não está à vista).
  const closeShareCard = () => {
    screenTransition.request({ kind: 'shrink' }, Date.now());
    setShowShareCard(false);
    requestAnimationFrame(() => {
      const el = itemByKey(sectionRef.current, 'card');
      requestAnimationFrame(() => shrinkTo(el ? el.getBoundingClientRect() : null));
    });
  };

  const onAction = (action: JourneyAction, event: MouseEvent<HTMLElement>) => {
    // a próxima ação tira o aviso "Perfil salvo."
    setNotice(null);
    rememberScreenItem(ITEM_MEMORY, action.id);
    if (action.id === 'battle') openBattle(event.currentTarget);
    else if (action.id === 'card') openTrainerCard(event.currentTarget);
    else if (action.id === 'edit') {
      editOpenerRef.current = 'edit';
      openEdit(event.currentTarget);
    }
  };

  const onPartner = () => rememberScreenItem(ITEM_MEMORY, 'partner');

  // A linha-resumo (G2): faz o mesmo que a ação que ela resume (o golpe abre a ficha; a batalha cresce dela).
  const onSummary = (event: MouseEvent<HTMLElement>) => {
    setNotice(null);
    rememberScreenItem(ITEM_MEMORY, 'summary');
    if (summary?.id === 'battle') openBattle(event.currentTarget, 'summary');
  };
  const summaryAction = summary ? actions.find((action) => action.id === summary.id) : undefined;

  const nested = depth > 0;
  const hints = useMemo(() => {
    if (showShareCard) return CARD_HINTS[cardCursor];
    if (view === 'battle') return BATTLE_HINTS;
    if (view === 'edit') {
      if (editDialog === 'text') return TEXT_HINTS;
      if (editDialog === 'text-buttons') return TEXT_BUTTON_HINTS;
      if (editDialog === 'choose') return CHOOSE_HINTS;
      if (editDialog === 'confirm') return CONFIRM_HINTS;
      return EDIT_HINTS;
    }
    const back: HintItem = nested ? ['B', 'voltar'] : ['START', 'menu'];
    return onTab
      ? consoleHints(['◀ ▶', 'aba'], ['✚', 'escolher'], back)
      : consoleHints(['✚', 'escolher'], ['A', 'abrir'], back);
  }, [view, onTab, nested, editDialog, showShareCard, cardCursor]);
  const battleLcd = battle
    ? {
        title: 'BATALHA',
        text: `TURNO ${battle.turnNumber} · ${battleTypeLabel(battle.battleType)}`,
      }
    : LCD;
  const moreBelow = useScreenMore(
    sectionRef,
    `${view}|${tab}|${actions.length}|${stripMessage}|${editDialog}`,
  );
  useStickyHeads(sectionRef, `${view}|${stripMessage}`);
  // a faixa de contadores nunca fica fatiada sob a barra depois de uma rolagem do cursor (r4 D2)
  useStripWhole(sectionRef, view);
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
    // com um diálogo aberto o ▼ sai (ele fala da tela, não do diálogo); com o Trainer Card, ele fala da moldura (a
    // ficha em texto na tela seguinte, R5)
    more: showShareCard ? cardMore : moreBelow && editDialog === null,
    ...(view === 'battle'
      ? { subview: 'battle' }
      : view === 'edit'
        ? { subview: 'edit' }
        : showShareCard
          ? { subview: 'card' }
          : {}),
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
      {/* Um h1 por tela, igual ao título da barra (G20). */}
      <h1 className="cs-sr">
        {view === 'battle' ? 'BATALHA' : view === 'edit' ? 'PERFIL' : 'JORNADA'}
      </h1>
      {/* Uma só região do leitor de tela, fora dos ramos: o recado da faixa (erro, "Perfil salvo." ou a sessão). */}
      <p className="cs-sr" role="status">
        {statusText}
      </p>
      {watchBattle ? <BattleWatch onState={onBattleState} /> : null}
      {view === 'battle' && battle ? (
        <>
          <JourneyBattle battle={battle} />
          {/* Alvo do B na batalha: encolhe de volta à linha BATALHA ATIVA (só o leitor de tela o vê). */}
          <button
            type="button"
            className="cs-sr"
            tabIndex={-1}
            data-console-back=""
            onClick={closeBattle}
          >
            Voltar à Jornada
          </button>
        </>
      ) : view === 'edit' ? (
        <JourneyEdit
          strip={
            <StatusStrip
              kind="journey"
              grow
              message={stripMessage}
              error={Boolean(stripError)}
              lead={stripLead}
              blinkKey={blinkKey}
              counters={<JourneyCounters counters={strip.counters} />}
            />
          }
          rows={profileRows({ canEditCustomization, canEditCover, canEditAvatar })}
          draft={profileDraft}
          onDraft={(next) => {
            // mudou o rascunho: o erro da tentativa anterior sai da faixa (e o da idade, se a idade mudou)
            if (next.age !== profileDraft.age) setAgeInvalid(false);
            setProfileDraft(next);
            setProfileEditError(null);
          }}
          trainerName={profile.trainerName}
          previewTitle={defaultTitle}
          coverUrl={cover.url}
          avatarUrl={avatar.url}
          onCover={cover.select}
          onAvatar={avatar.select}
          canSave={canEditCustomization}
          saving={profileSaveStatus === 'saving'}
          changed={draftChanged(profileDraft, customizationDraft(currentCustomization))}
          ageError={ageInvalid}
          onCheck={checkProfileDraft}
          onSave={() => void saveProfileCustomization()}
          onDiscard={cancelProfileEditing}
          onBack={cancelProfileEditing}
          onDialog={setEditDialog}
        />
      ) : (
        <>
          {/* a faixa abre a tela na largura toda (G1): uma linha fina de contadores, ou o recado que cresce */}
          <div className="journey-layout">
            <StatusStrip
              kind="journey"
              grow
              message={stripMessage}
              error={Boolean(stripError)}
              lead={stripLead}
              blinkKey={blinkKey}
              counters={<JourneyCounters counters={strip.counters} />}
            />
            {/* a linha-resumo do celular (G2): o que pede atenção, logo abaixo da faixa (na tela larga as ações já
                estão à vista e ela some) */}
            {summary && summaryAction ? (
              summaryAction.href ? (
                <a
                  className={`journey-summary is-${summary.id}`}
                  href={summaryAction.href}
                  data-hub-parent={summaryAction.parent}
                  data-cursor=""
                  data-item="summary"
                  data-lcd-title={summary.plate}
                  data-lcd={summaryAction.detail}
                  aria-label={`${summary.plate} ${summary.text}. ${summaryAction.detail}`}
                  onClick={onSummary}
                >
                  <SummaryBody plate={summary.plate} text={summary.text} />
                </a>
              ) : (
                <button
                  type="button"
                  className={`journey-summary is-${summary.id}`}
                  data-cursor=""
                  data-item="summary"
                  data-lcd-title={summary.plate}
                  data-lcd={summaryAction.detail}
                  aria-label={`${summary.plate} ${summary.text}. ${summaryAction.detail}`}
                  onClick={onSummary}
                >
                  <SummaryBody plate={summary.plate} text={summary.text} />
                </button>
              )
            ) : null}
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
