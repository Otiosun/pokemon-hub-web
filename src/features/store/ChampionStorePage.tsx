import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createActionLatch } from '../../console/actionLatch';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { PlateText } from '../../console/PlateText';
import { readScreenItem, rememberScreenItem } from '../../console/screenMemory';
import { GoIcon, StatusStrip, StripCount } from '../../console/screens/collection/StatusStrip';
import { indexHints } from '../../console/screens/pokedex/pokedexIndexView';
import { ScreenState } from '../../console/screens/ScreenState';
import { StoreCart } from '../../console/screens/store/StoreCart';
import {
  StoreBallTile,
  StoreOfferDetail,
  StorePixelBall,
} from '../../console/screens/store/StoreOfferDetail';
import { STORE_INTRO, STORE_OFFERS } from '../../console/screens/store/storeOffers';
import {
  addButtonState,
  cartAnnouncement,
  offerFacts,
  STORE_COPY,
  type StoreCard,
  sentenceCase,
  storeBarTitle,
  storeCards,
  storeHints,
  storeMinis,
  storeSpoken,
  storeTitle,
  thumbLoading,
} from '../../console/screens/store/storeView';
import { useStoreCart } from '../../console/screens/store/useStoreCart';
import { sfx } from '../../console/sfx';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import { useWideScreen } from '../../console/useWideScreen';
import { championStoreCartCount, championStoreCartTotal } from './championStoreCartModel';
import { CHAMPION_STORE_BY_CODE, formatBrl } from './championStoreCatalog';
import '../../console/screens/collection/owned-parts.css';
import '../../console/screens/store/store-screen.css';

type StoreView =
  | { kind: 'list' }
  | { kind: 'about' }
  | { kind: 'pass'; code: string }
  | { kind: 'cart' };

/** Memória da tela (Ruling 1): o cartão aberto ('about', 'cart' ou o código da Gamepass), para o cursor voltar a ele. */
const SCREEN = 'store';
const ABOUT = 'about';
const CART = 'cart';
const LIST_LCD = {
  title: 'CHAMPION STORE',
  text: 'As Gamepasses de Pokémon Beyond. O carrinho só prepara o pedido para o atendimento.',
};
const ABOUT_LCD = 'O que são as Gamepasses e como elas funcionam.';
const ABOUT_HINTS = consoleHints(['✚', 'ler'], ['B', 'voltar']);
/** O recado de quando outra aba muda o carrinho: na fala e na barra de dicas (fora da pergunta ESVAZIAR, que fica
 * com as dicas dela), por 2,2 s (a faixa não muda). */
const TAB_NOTICE = 'Carrinho atualizado em outra aba';
const TAB_NOTICE_MS = 2200;
/** As dicas da pergunta ESVAZIAR (as da ConfirmBox, como no PERFIL). */
const CONFIRM_HINTS = consoleHints(['✚', 'escolher'], ['A', 'confirmar'], ['B', 'não']);
const EMPTY_LCD = 'Volta para o catálogo das Gamepasses.';
/** Quanto do primeiro bloco de leitura aparece ao abrir uma sub-tela, quando ele começa abaixo da borda. */
const PEEK_PX = 72;
/** O tamanho das 3 artes de abertura (a página não pula quando elas chegam). */
const INTRO_SIZES = [
  [736, 414],
  [735, 440],
  [734, 277],
] as const;

/** Uma arte de abertura na moldura de cartão (só a primeira carrega já). */
function IntroArt({ index }: { index: 0 | 1 | 2 }) {
  const art = STORE_INTRO.arts[index];
  const [width, height] = INTRO_SIZES[index];
  if (!art) return null;
  return (
    <figure className="store-frame">
      <img
        src={art.src}
        alt={art.alt}
        width={width}
        height={height}
        decoding="async"
        loading={index === 0 ? undefined : 'lazy'}
      />
    </figure>
  );
}
const OFFER_BY_CODE = new Map(STORE_OFFERS.map((offer) => [offer.code, offer] as const));

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

function isStoreRoute(route: string | null): boolean {
  if (!route) return false;
  return route.split(/[?#]/)[0]?.replace(/\/$/, '') === '/champion-store';
}

/** O preço do cartão: o valor em placa; "A partir de" (com minúscula) fica em DotGothic, numa linha própria. */
function CardPrice({ parts }: { parts: StoreCard['priceParts'] }) {
  return (
    <span className="pass-price">
      {parts.from ? <small className="pass-from">A partir de</small> : null} {parts.value}
    </span>
  );
}

/** A miniatura do cartão: o sprite de pixel, a ilustração 176 × 176 (nítida no celular), ou a Poké Ball de pixel. */
function CardArt({ card, loading }: { card: StoreCard; loading: 'lazy' | undefined }) {
  if (!card.art) return <StorePixelBall />;
  return (
    <img
      className={card.art.pixel ? 'is-pixel' : undefined}
      src={card.art.thumb}
      alt=""
      width={card.art.pixel ? 30 : 176}
      height={card.art.pixel ? 30 : 176}
      decoding="async"
      loading={loading}
    />
  );
}

/** A tela bate com a consulta de mídia? (um limite de desenho, como o DESK_MEDIA do ChooseMenu; nada é medido) */
function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/** O computador (o mesmo limite da casca): a primeira tela da grade mostra 2 fileiras de 4. */
const DESK_MEDIA = '(min-width: 900px) and (min-height: 520px)';
/** O celular estreito (320): CHAMPION STORE não cabe na barra. */
const NARROW_MEDIA = '(max-width: 359px)';

/**
 * Champion Store como a tela STORE do console (protótipo SCREENS.store + detail kind 'pass'): a faixa com
 * GAMEPASSES e CARRINHO, o cartão "Sobre as Gamepasses" e a grade das 23 Gamepasses; A abre a ficha (o cartão cresce)
 * e B encolhe de volta, com o cursor no cartão. O carrinho é o de hoje (localStorage), sem rede: a loja não cobra.
 */
export function ChampionStorePage() {
  const { cart, add, setQuantity, remove, clear, external } = useStoreCart();
  const [view, setView] = useState<StoreView>({ kind: 'list' });
  const [variant, setVariant] = useState<string | undefined>(undefined);
  // A última adição da ficha: a região do leitor de tela diz o carrinho novo (e não o nome da Gamepass).
  const [added, setAdded] = useState(false);
  // De onde o carrinho abriu: B volta à ficha (o código) ou à lista (null).
  const [cartFrom, setCartFrom] = useState<string | null>(null);
  // O que o carrinho disse por último ao leitor de tela (a mudança ou a cópia); null = o carrinho como está.
  const [cartStatus, setCartStatus] = useState<string | null>(null);
  // A pergunta ESVAZIAR aberta: as dicas viram as dela.
  const [cartAsking, setCartAsking] = useState(false);
  // Voltando do carrinho à ficha: o cursor volta ao VER CARRINHO dela (e a peça encolhe até ele).
  const toPassCartRef = useRef(false);
  const route = useConsoleRoute();
  const depth = useConsoleDepth();
  // o TOTAL na faixa só na tela larga (≥ WIDE_SCREEN_PX): no celular em pé ele fica no mini do LCD
  const wide = useWideScreen();
  // a primeira tela da grade carrega já, o resto quando chega perto (T7); a barra curta no celular estreito (T4)
  const desk = useMedia(DESK_MEDIA);
  const narrow = useMedia(NARROW_MEDIA);
  const sectionRef = useRef<HTMLElement>(null);
  const cardsRef = useRef(new Map<string, HTMLElement>());
  // A rolagem da lista quando uma sub-tela abriu: volta junto com o cursor (a sub-tela abre no topo).
  const listTopRef = useRef(0);
  // O cartão que acabou de fechar: o cursor volta a ele e a peça encolhe até ele.
  const returningRef = useRef<string | null>(null);
  const enteredRef = useRef(false);
  // A, clique e Enter no mesmo tick em ADICIONAR somam uma unidade só (Review Focus 3).
  const addLatchRef = useRef(createActionLatch());
  // Quantas vezes ADICIONAR somou na ficha aberta (a plaquinha do número pisca a cada uma).
  const [bump, setBump] = useState(0);
  // O verbo do A do item sob o cursor (`data-hint-a`): as dicas da ficha e do carrinho dizem o que o A faz.
  const [hintA, setHintA] = useState<string | null>(null);
  // Outra aba mudou o carrinho: o recado curto na barra de dicas e na fala.
  const [tabNotice, setTabNotice] = useState(false);

  const cards = useMemo(() => storeCards(cart), [cart]);
  const count = championStoreCartCount(cart);
  const total = formatBrl(championStoreCartTotal(cart));
  const offer = view.kind === 'pass' ? (OFFER_BY_CODE.get(view.code) ?? null) : null;
  const product = view.kind === 'pass' ? (CHAMPION_STORE_BY_CODE.get(view.code) ?? null) : null;
  const chosen = product ? (variant ?? product.variants?.[0]?.code) : undefined;
  const addState = product ? addButtonState(product, chosen, cart) : null;
  const passTitle = product ? storeTitle(product, chosen) : '';
  const passFacts = product && offer ? offerFacts(product, offer, chosen, cart) : [];
  // o preço da escolha (a variante marcada), o mesmo dos fatos da ficha
  const passPrice = passFacts[0]?.value ?? '';
  // o LCD da ficha diz o mesmo que o do cartão (nome, preço e categoria)
  const passLcd =
    view.kind === 'pass' ? (cards.find((card) => card.code === view.code)?.lcd ?? null) : null;

  const cardRef = (code: string) => (node: HTMLElement | null) => {
    if (node) cardsRef.current.set(code, node);
    else cardsRef.current.delete(code);
  };

  // Entrando na loja: o cursor começa no cartão "Sobre as Gamepasses" (um quadro depois: a casca volta a tela ao topo
  // e recomeça o cursor no efeito da troca de rota).
  const onStoreRoute = isStoreRoute(route);
  useEffect(() => {
    if (!onStoreRoute || enteredRef.current) return;
    const frame = requestAnimationFrame(() => {
      enteredRef.current = true;
      const screen = consoleScreen();
      const first = cardsRef.current.get(ABOUT);
      if (!screen) return;
      screen.scrollTop = 0;
      if (first) focusCursor(screen, first, { scroll: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [onStoreRoute]);

  // Troca de sub-tela, antes da pintura: a sub-tela abre no topo com o cursor no primeiro item dela; a volta devolve a
  // rolagem da lista, o cursor ao cartão e diz à casca até onde a peça encolhe (um quadro depois).
  const viewKey = view.kind === 'pass' ? `pass:${view.code}` : view.kind;
  const previousViewRef = useRef(viewKey);
  useLayoutEffect(() => {
    if (previousViewRef.current === viewKey) return;
    previousViewRef.current = viewKey;
    const screen = consoleScreen();
    if (!screen) return;
    if (viewKey !== 'list' && toPassCartRef.current) {
      toPassCartRef.current = false;
      const button = sectionRef.current?.querySelector<HTMLElement>('.store-to-cart');
      if (button) {
        focusCursor(screen, button);
        requestAnimationFrame(() => shrinkTo(button.getBoundingClientRect()));
        return;
      }
    }
    if (viewKey === 'cart') {
      // o carrinho abre no topo (a faixa inteira) com o cursor no primeiro controle: rola só se ele não couber
      screen.scrollTop = 0;
      const first = sectionRef.current?.querySelector<HTMLElement>('.store-sub [data-cursor]');
      if (first) focusCursor(screen, first);
      else screen.focus({ preventScroll: true });
      return;
    }
    if (viewKey !== 'list') {
      screen.scrollTop = 0;
      const first = sectionRef.current?.querySelector<HTMLElement>('.store-sub [data-cursor]');
      if (first) {
        // o primeiro item é um bloco de leitura: a sub-tela abre no topo (a arte e o nome à vista) e só rola se o
        // bloco começar abaixo da borda, até as primeiras linhas dele aparecerem
        focusCursor(screen, first, { scroll: false });
        const below =
          first.getBoundingClientRect().top - (screen.getBoundingClientRect().bottom - PEEK_PX);
        if (below > 0) screen.scrollTop += Math.ceil(below);
      } else screen.focus({ preventScroll: true });
      return;
    }
    screen.scrollTop = listTopRef.current;
    const key = returningRef.current ?? readScreenItem(SCREEN);
    returningRef.current = null;
    const card = key ? cardsRef.current.get(key) : undefined;
    if (!card) {
      const first = cardsRef.current.get(ABOUT);
      if (first) focusCursor(screen, first);
      requestAnimationFrame(() => shrinkTo(null));
      return;
    }
    focusCursor(screen, card);
    requestAnimationFrame(() => shrinkTo(card.getBoundingClientRect()));
  }, [viewKey]);

  /** Abre uma sub-tela a partir de um cartão da lista: o cartão cresce até virar a tela. */
  const openFrom = (key: string, anchor: HTMLElement, next: StoreView) => {
    listTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(SCREEN, key);
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setAdded(false);
    setBump(0);
    setVariant(undefined);
    setCartStatus(null);
    setView(next);
  };

  const backToList = () => {
    // o carrinho aberto da ficha volta ao cartão daquela Gamepass (VER GAMEPASSES do carrinho vazio)
    const key =
      view.kind === 'pass' ? view.code : view.kind === 'about' ? ABOUT : (cartFrom ?? CART);
    returningRef.current = key;
    setCartFrom(null);
    screenTransition.request({ kind: 'shrink' }, Date.now());
    setAdded(false);
    setView({ kind: 'list' });
  };

  const openCartFromList = (anchor: HTMLElement) => {
    setCartFrom(null);
    openFrom(CART, anchor, { kind: 'cart' });
  };

  const openCartFromPass = () => {
    if (view.kind !== 'pass') return;
    const button = sectionRef.current?.querySelector<HTMLElement>('.store-to-cart');
    if (button) {
      screenTransition.request({ kind: 'grow', from: button.getBoundingClientRect() }, Date.now());
    }
    setCartFrom(view.code);
    setAdded(false);
    setCartStatus(null);
    setView({ kind: 'cart' });
  };

  const back = () => {
    if (view.kind === 'cart' && cartFrom) {
      toPassCartRef.current = true;
      screenTransition.request({ kind: 'shrink' }, Date.now());
      setView({ kind: 'pass', code: cartFrom });
      setCartFrom(null);
      return;
    }
    backToList();
  };

  const onAdd = () => {
    if (!product || !addState) return;
    // NO CARRINHO / INDISPONÍVEL: o toque é recusado com o som de erro (o botão tem som próprio, a casca não toca)
    if (addState.disabled) {
      sfx.play('error');
      return;
    }
    const latch = addLatchRef.current;
    if (!latch.enter()) return;
    // solta no próximo quadro: um toque, uma unidade; o toque seguinte (de verdade) soma de novo
    requestAnimationFrame(() => latch.leave());
    sfx.play('select');
    add(product.code, chosen);
    setAdded(true);
    setBump((n) => n + 1);
  };

  // O cursor andou (ou o item sob ele mudou: + no máximo, NO CARRINHO): as dicas leem o verbo do A de novo. Sem
  // dependências de propósito (code-r2 #4): o verbo muda com o item sob o cursor, que nenhum estado daqui descreve;
  // o setHintA funcional não desenha de novo quando o verbo é o mesmo.
  useLayoutEffect(() => {
    const active = document.activeElement;
    const inside = active instanceof HTMLElement && sectionRef.current?.contains(active);
    const next = inside ? (active.dataset.hintA ?? null) : null;
    setHintA((current) => (current === next ? current : next));
  });

  // Outra aba mudou o carrinho: o recado fica 2,2 s e sai sozinho (cada mudança nova recomeça a conta).
  useEffect(() => {
    if (external === 0) return;
    setTabNotice(true);
    const timer = window.setTimeout(() => setTabNotice(false), TAB_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [external]);

  // O carrinho esvaziou com ele aberto (SIM no ESVAZIAR, − ou REMOVER na última linha, outra aba): o cursor vai ao
  // VER GAMEPASSES da tela vazia.
  const cartEmpty = cart.length === 0;
  const wasEmptyRef = useRef(cartEmpty);
  useLayoutEffect(() => {
    const was = wasEmptyRef.current;
    wasEmptyRef.current = cartEmpty;
    // o que o carrinho disse por último não vale mais (outra aba pode encher de novo: a região diz o carrinho atual)
    if (cartEmpty) setCartStatus(null);
    if (view.kind !== 'cart' || !cartEmpty || was) return;
    const screen = consoleScreen();
    const action = sectionRef.current?.querySelector<HTMLElement>('.store-cart [data-cursor]');
    if (!screen || !action) return;
    screen.scrollTop = 0;
    focusCursor(screen, action);
  }, [cartEmpty, view.kind]);

  const moreBelow = useScreenMore(sectionRef, `${viewKey}|${cards.length}|${cart.length}`);
  const listHints = useMemo(
    () => consoleHints(['✚', 'escolher'], ['A', 'ver'], ...indexHints({ view: 'state', depth })),
    [depth],
  );
  const actionHints = useMemo(() => consoleHints(...storeHints(hintA)), [hintA]);
  const title =
    view.kind === 'about'
      ? 'GAMEPASSES'
      : view.kind === 'pass'
        ? passTitle
        : view.kind === 'cart'
          ? 'CARRINHO'
          : 'CHAMPION STORE';
  useConsoleChrome({
    // a barra: o nome da loja na ficha; abaixo de 360px a forma curta (o h1 escondido segue com o nome inteiro)
    title: storeBarTitle(view.kind === 'pass' ? 'CHAMPION STORE' : title, narrow),
    green: 'STORE',
    // com a pergunta ESVAZIAR aberta as dicas são sempre as dela (o recado de outra aba vai só para a fala)
    hints:
      view.kind === 'cart' && cartAsking && !cartEmpty ? (
        CONFIRM_HINTS
      ) : tabNotice ? (
        <span className="cs-hint store-hint-notice">{TAB_NOTICE}</span>
      ) : view.kind === 'list' ? (
        listHints
      ) : view.kind === 'about' ? (
        ABOUT_HINTS
      ) : (
        actionHints
      ),
    lcd:
      view.kind === 'pass' && passLcd
        ? passLcd
        : view.kind === 'about'
          ? { title: 'GAMEPASSES', text: ABOUT_LCD }
          : view.kind === 'cart'
            ? { title: 'CARRINHO', text: STORE_COPY.checkoutNote }
            : LIST_LCD,
    // uma regra só em toda a loja: ITENS n à esquerda, o total à direita (curtas: nunca quebram)
    minis: storeMinis(cart),
    // com a pergunta ESVAZIAR aberta a tela está travada pelo véu: o ▼ apaga
    more: moreBelow && !(view.kind === 'cart' && cartAsking && !cartEmpty),
    ...(view.kind === 'list' ? {} : { subview: view.kind }),
  });

  // Uma só região do leitor de tela, fora dos ramos: a lista com a contagem, a sub-tela aberta, ou o carrinho depois
  // de ADICIONAR (a fala do Rotom da ficha é a descrição dela, nunca lida de novo aqui).
  const srText = tabNotice
    ? `${TAB_NOTICE}. ${cartAnnouncement(cart)}`
    : view.kind === 'pass' && product
      ? added
        ? cartAnnouncement(cart)
        : storeSpoken(`${passTitle}, ${passPrice}.`)
      : view.kind === 'about'
        ? 'Sobre as Gamepasses.'
        : view.kind === 'cart'
          ? cartEmpty
            ? cartAnnouncement(cart)
            : (cartStatus ?? cartAnnouncement(cart))
          : `${cards.length} Gamepasses. ${cartAnnouncement(cart)}`;

  return (
    <section
      ref={sectionRef}
      className={`store-screen is-${view.kind}`}
      aria-label="Champion Store"
      // o cursor chegou a outro item: as dicas dizem o verbo do A dele
      onFocus={(event) => {
        const next =
          event.target instanceof HTMLElement ? (event.target.dataset.hintA ?? null) : null;
        setHintA((current) => (current === next ? current : next));
      }}
    >
      <h1 className="cs-sr">{title}</h1>
      <p className="cs-sr" role="status">
        {srText}
      </p>
      {view.kind === 'list' ? (
        <>
          <StatusStrip
            kind="store"
            message=""
            error={false}
            counters={
              <>
                <StripCount label="GAMEPASSES" value={cards.length} />
                <StripCount label="CARRINHO" value={count} end={!wide} />
                {wide ? <StripCount label="TOTAL" value={total} end /> : null}
              </>
            }
            aside={
              <button
                ref={cardRef(CART)}
                type="button"
                className="store-cart-link strip-link"
                data-cursor=""
                data-lcd-title="CARRINHO"
                data-lcd={`${count} ${count === 1 ? 'item' : 'itens'} · ${total}`}
                data-hint-a="ver carrinho"
                // o nome começa pelo texto visível (VER CARRINHO), WCAG 2.5.3
                aria-label={`Ver carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}
                onClick={(event) => openCartFromList(event.currentTarget)}
              >
                <span className="strip-link-text">VER CARRINHO</span>
                <GoIcon />
              </button>
            }
          />
          {/* o cartão de abertura fica fora da lista (ela conta só as 23 Gamepasses), num grupo próprio do cursor:
              ▼ dele vai à 1ª Gamepass, ▲ da 1ª fileira volta a ele */}
          <div className="store-about-cell" data-cursor-cols="1">
            <button
              ref={cardRef(ABOUT)}
              type="button"
              className="store-about"
              data-cursor=""
              data-lcd-title="GAMEPASSES"
              data-lcd={ABOUT_LCD}
              aria-label="Sobre as Gamepasses"
              onClick={(event) => openFrom(ABOUT, event.currentTarget, { kind: 'about' })}
            >
              <span className="store-about-art" aria-hidden="true">
                <img
                  src={STORE_INTRO.card.src}
                  alt=""
                  width={STORE_INTRO.card.width}
                  height={STORE_INTRO.card.height}
                  decoding="async"
                />
              </span>
              <span className="store-about-text">
                <small className="store-about-tag">
                  <PlateText text="SOBRE AS GAMEPASSES" />
                </small>
                <b className="store-about-title">{STORE_INTRO.title}</b>
                <span className="store-about-lead" aria-hidden="true">
                  {ABOUT_LCD}
                </span>
              </span>
            </button>
          </div>
          <ul className="store-grid" data-cursor-cols="2" aria-label="Gamepasses">
            {cards.map((card, index) => (
              <li key={card.code}>
                <button
                  ref={cardRef(card.code)}
                  type="button"
                  className="pass"
                  data-cursor=""
                  data-item={card.code}
                  data-store-code={card.code}
                  data-lcd-title={card.lcd.title}
                  data-lcd={card.lcd.text}
                  aria-label={`${card.name}, ${sentenceCase(card.category)}, ${card.price}${card.inCart > 0 ? `, ${card.inCart} no carrinho` : ''}`}
                  onClick={(event) =>
                    openFrom(card.code, event.currentTarget, { kind: 'pass', code: card.code })
                  }
                >
                  <span className="pass-tag">
                    <PlateText text={card.category} />
                  </span>
                  {/* a marca ×n fica presa no canto da miniatura (nunca sobre a etiqueta da categoria) */}
                  <span className="pass-media">
                    <span className="pass-art">
                      <CardArt card={card} loading={thumbLoading(index, desk)} />
                    </span>
                    {card.inCart > 0 ? <span className="pass-count">×{card.inCart}</span> : null}
                  </span>
                  <b className="pass-name">{card.name}</b>
                  <CardPrice parts={card.priceParts} />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          {view.kind === 'about' ? (
            <article className="store-sub store-about-page" aria-label={STORE_INTRO.title}>
              <h2
                className="store-heading store-read"
                tabIndex={-1}
                data-cursor=""
                data-lcd-title="GAMEPASSES"
                data-lcd={ABOUT_LCD}
              >
                <PlateText text={STORE_INTRO.title} />
              </h2>
              <IntroArt index={0} />
              {STORE_INTRO.about.map((text, index) => (
                <p
                  // biome-ignore lint/suspicious/noArrayIndexKey: texto fixo, a ordem não muda
                  key={`about-${index}`}
                  className="store-read"
                  tabIndex={-1}
                  data-cursor=""
                  data-lcd-title="GAMEPASSES"
                  data-lcd={ABOUT_LCD}
                >
                  {text}
                </p>
              ))}
              <IntroArt index={1} />
              <h2
                className="store-heading store-read"
                tabIndex={-1}
                data-cursor=""
                data-lcd-title="COMO FUNCIONAM?"
                data-lcd={ABOUT_LCD}
              >
                {STORE_INTRO.howTitle}
              </h2>
              <IntroArt index={2} />
              {STORE_INTRO.how.map((text, index) => (
                <p
                  // biome-ignore lint/suspicious/noArrayIndexKey: texto fixo, a ordem não muda
                  key={`how-${index}`}
                  className="store-read"
                  tabIndex={-1}
                  data-cursor=""
                  data-lcd-title="COMO FUNCIONAM?"
                  data-lcd={ABOUT_LCD}
                >
                  {text}
                </p>
              ))}
            </article>
          ) : null}
          {view.kind === 'pass' && offer && product && addState && passLcd ? (
            <div className="store-sub cs-detail store-detail">
              <StoreOfferDetail
                offer={offer}
                product={product}
                title={passTitle}
                facts={passFacts}
                variant={chosen}
                addState={addState}
                lcd={passLcd}
                bump={bump}
                onVariant={(code) => {
                  setAdded(false);
                  setVariant(code);
                }}
                onAdd={onAdd}
                onCart={openCartFromPass}
              />
            </div>
          ) : null}
          {view.kind === 'cart' ? (
            <div className={`store-sub store-cart${cartEmpty ? ' is-empty' : ''}`}>
              {cartEmpty ? (
                <ScreenState
                  plate={STORE_COPY.emptyTitle}
                  mark="ball"
                  // a bola da loja (a mesma da ficha sem arte), no ladrilho da noite
                  art={<StoreBallTile size="state" />}
                  lines={[STORE_COPY.emptyLine]}
                  action={{
                    label: 'VER GAMEPASSES',
                    lcd: EMPTY_LCD,
                    hint: 'abrir',
                    onPress: backToList,
                  }}
                />
              ) : (
                <StoreCart
                  cart={cart}
                  onQuantity={setQuantity}
                  onRemove={remove}
                  onClear={clear}
                  onStatus={setCartStatus}
                  onAsking={setCartAsking}
                />
              )}
            </div>
          ) : null}
          {/* Alvo do B na sub-tela: volta à ficha ou encolhe de volta ao cartão (só o leitor de tela o vê). */}
          <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={back}>
            Voltar à Champion Store
          </button>
        </>
      )}
    </section>
  );
}
