import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useConsoleChrome, useConsoleDepth } from '../../ConsoleContext';
import { consoleHints } from '../../consoleHints';
import { backHint } from '../../consoleRules';
import { screenTransition, shrinkTo } from '../../consoleTransition';
import { PlateText } from '../../PlateText';
import { readScreenItem, rememberScreenItem } from '../../screenMemory';
import { sfx } from '../../sfx';
import { readingTitle } from '../../textCase';
import { focusCursor } from '../../useConsoleInput';
import { useScreenMore } from '../../useScreenMore';
import { useWideScreen } from '../../useWideScreen';
import { SystemsBlock, SystemsReading, SystemsThumb } from './SystemsReading';
import {
  SYSTEMS_GUIDES,
  SYSTEMS_INTRO,
  SYSTEMS_LABELS,
  type SystemsGuide,
  type SystemsGuideKey,
} from './systemsContent';
import {
  guideBarTitle,
  guideHeading,
  guideSections,
  pageCard,
  pageCounter,
  pageIcon,
  pageNeighbors,
  pageStatus,
} from './systemsView';
import '../collection/owned-parts.css';
import './systems-screen.css';

type SystemsView = { kind: 'list' } | { kind: 'page'; id: string } | { kind: 'about' };

/** Memória da tela (o cartão aberto), para o cursor voltar a ele: o índice e cada guia têm a sua. */
const INDEX_MEMORY = 'systems';
const ABOUT = 'about';
/**
 * ◀ ▶ SEGURADO (`event.repeat`) vira no máximo uma página a cada 250 ms (como as espécies da Pokédex); toques
 * separados nunca são descartados (só a trava curta da casca, a da troca de tela, vale para eles).
 */
const TURN_MS = 250;
const INDEX_LCD = { title: 'Sistemas', text: 'Profissões, progressão e treinamentos.' };
const ABOUT_LCD = { title: 'Sobre o Beyond', text: 'A jornada e a criação do seu treinador.' };
const ABOUT_HINTS = consoleHints(['✚', 'ler'], ['B', 'voltar']);
// no celular o direcional some das dicas: o "◀ ▶ página" de toque diz que dá para virar (o direcional da tela vira)
const PAGE_HINTS = consoleHints(
  ['◀ ▶', 'página'],
  ['◀ ▶', 'página', 'touch'],
  ['✚', 'ler'],
  ['B', 'voltar'],
);

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

/** O verbo do A do item com o cursor (`data-hint-a`) dentro da tela, ou nenhum. */
function hintAOf(section: HTMLElement | null, target: EventTarget | null): string | null {
  const inside = target instanceof HTMLElement && Boolean(section?.contains(target));
  return inside ? (target.dataset.hintA ?? null) : null;
}

/**
 * Os Sistemas como telas do console (DA §10.5): o índice (`guide = null`: o cartão SOBRE O BEYOND e os 3 guias, que
 * são links) e cada guia (os cartões das páginas). A abre a página crescendo do cartão; ◀ ▶ (teclado, direcional e
 * os botões do fim) viram a página sem dar a volta; B encolhe de volta ao cartão da página em que se parou.
 */
function SystemsScreen({ guide }: { guide: SystemsGuide | null }) {
  const [view, setView] = useState<SystemsView>({ kind: 'list' });
  const [hintA, setHintA] = useState<string | null>(null);
  const depth = useConsoleDepth();
  const wide = useWideScreen();
  const sectionRef = useRef<HTMLElement>(null);
  const cardsRef = useRef(new Map<string, HTMLElement>());
  const listTopRef = useRef(0);
  const returningRef = useRef<string | null>(null);
  const lastTurnRef = useRef(Number.NEGATIVE_INFINITY);
  const memory = guide ? `systems:${guide.key}` : INDEX_MEMORY;

  const pageView = guide && view.kind === 'page' ? view : null;
  const turn = pageView ? pageNeighbors(guide as SystemsGuide, pageView.id) : null;
  const page = turn && guide ? (guide.pages[turn.index] ?? null) : null;

  const cardRef = (key: string) => (node: HTMLElement | null) => {
    if (node) cardsRef.current.set(key, node);
    else cardsRef.current.delete(key);
  };

  // Entrando na tela: o cursor no cartão lembrado (a volta de um guia) ou no primeiro, um quadro depois (a casca
  // volta a tela ao topo e recomeça o cursor no efeito da troca de rota).
  // biome-ignore lint/correctness/useExhaustiveDependencies: só ao montar
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const screen = consoleScreen();
      if (!screen) return;
      const key = readScreenItem(memory);
      const card =
        (key ? cardsRef.current.get(key) : undefined) ?? cardsRef.current.values().next().value;
      if (!card) return;
      screen.scrollTop = 0;
      focusCursor(screen, card, { scroll: Boolean(key) });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Troca de sub-tela, antes da pintura: a página abre (ou vira) no topo com o cursor no primeiro item dela; a volta
  // devolve a rolagem da lista, o cursor ao cartão e diz à casca até onde a peça encolhe.
  const viewKey = view.kind === 'page' ? `page:${view.id}` : view.kind;
  const previousViewRef = useRef(viewKey);
  useLayoutEffect(() => {
    if (previousViewRef.current === viewKey) return;
    previousViewRef.current = viewKey;
    const screen = consoleScreen();
    if (!screen) return;
    if (viewKey !== 'list') {
      screen.scrollTop = 0;
      // o cursor começa no cabeçalho da página (não na tecla ❚❚ da arte, que vem antes no documento)
      const first =
        sectionRef.current?.querySelector<HTMLElement>('.sys-sub .sys-head[data-cursor]') ??
        sectionRef.current?.querySelector<HTMLElement>('.sys-sub [data-cursor]');
      if (first) focusCursor(screen, first, { scroll: false });
      else screen.focus({ preventScroll: true });
      return;
    }
    screen.scrollTop = listTopRef.current;
    const key = returningRef.current ?? readScreenItem(memory);
    returningRef.current = null;
    const card = key ? cardsRef.current.get(key) : undefined;
    if (!card) {
      requestAnimationFrame(() => shrinkTo(null));
      return;
    }
    focusCursor(screen, card);
    requestAnimationFrame(() => shrinkTo(card.getBoundingClientRect()));
  }, [viewKey, memory]);

  /** Abre uma sub-tela a partir de um cartão: o cartão cresce até virar a tela. */
  const openFrom = (key: string, anchor: HTMLElement, next: SystemsView) => {
    listTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(memory, key);
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setView(next);
  };

  const back = () => {
    returningRef.current = view.kind === 'page' ? view.id : ABOUT;
    screenTransition.request({ kind: 'shrink' }, Date.now());
    setView({ kind: 'list' });
  };

  /**
   * Vira para a página `id` (a vizinha); sem vizinha, o som de erro. Só a tecla segurada (`held`) tem a trava de
   * 250 ms: toque, clique ou tecla apertada de novo sempre viram.
   */
  const flip = (id: string | null, held = false) => {
    const now = performance.now();
    if (held && now - lastTurnRef.current < TURN_MS) return;
    lastTurnRef.current = now;
    if (!id) {
      sfx.play('error');
      return;
    }
    sfx.play('page');
    screenTransition.request({ kind: 'page' }, Date.now());
    rememberScreenItem(memory, id);
    setView({ kind: 'page', id });
  };

  // ← → do teclado e o ◀ ▶ do direcional (que chega como tecla nos itens com data-cursor-adjust) viram a página.
  // Alt/Ctrl/Meta/Shift + seta são do navegador e do sistema (Alt+← volta no histórico): saem antes de tudo.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!turn || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!(event.target instanceof HTMLElement) || !event.target.hasAttribute('data-cursor-adjust'))
      return;
    event.preventDefault();
    event.stopPropagation();
    flip(event.key === 'ArrowLeft' ? turn.prev : turn.next, event.repeat);
  };

  // O verbo do A do item sob o cursor (`data-hint-a`), lido num lugar só (C43): o foco que chega (onFocus) e cada
  // desenho (o item sob o cursor pode trocar de verbo sem o foco andar, como a ❚❚ da arte).
  const syncHintA = (target: EventTarget | null) => {
    const next = hintAOf(sectionRef.current, target);
    setHintA((current) => (current === next ? current : next));
  };
  useLayoutEffect(() => {
    syncHintA(document.activeElement);
  });

  const moreBelow = useScreenMore(sectionRef, viewKey);
  const listHints = useMemo(
    () => consoleHints(['✚', 'escolher'], ['A', hintA ?? 'ler'], backHint({ depth })),
    [hintA, depth],
  );
  // no botão de virar (ou na pausa da arte) o A diz o que faz; ◀ ▶ continuam virando — no celular também (o "◀ ▶
  // página" de toque fica, o B sai: o celular mostra duas dicas, B7)
  const pageHints = useMemo(
    () =>
      hintA
        ? consoleHints(['◀ ▶', 'página'], ['◀ ▶', 'página', 'touch'], ['A', hintA], ['B', 'voltar'])
        : PAGE_HINTS,
    [hintA],
  );

  // a página aberta: na tela larga a barra fica com o guia (o contador está na barra de virar); na estreita, "PÁG. 3/12"
  const title =
    guide && turn
      ? guideBarTitle(guide, pageCounter(turn.index, turn.total), wide)
      : guide
        ? guide.title
        : view.kind === 'about'
          ? 'SOBRE O BEYOND'
          : 'SISTEMAS';
  // o h1 escondido diz sempre o guia e a página (nunca o "PÁG. 3/12" curto da barra, M2)
  const heading = guide && page ? guideHeading(guide, page) : title;
  const listLcd = guide ? { title: readingTitle(guide.title), text: guide.summary } : INDEX_LCD;
  useConsoleChrome({
    title,
    green: 'SISTEMAS',
    hints: view.kind === 'list' ? listHints : view.kind === 'about' ? ABOUT_HINTS : pageHints,
    lcd:
      page && turn
        ? pageCard(page, { index: turn.index, total: turn.total }).lcd
        : view.kind === 'about'
          ? ABOUT_LCD
          : listLcd,
    more: moreBelow,
    ...(view.kind === 'list' ? {} : { subview: viewKey }),
  });

  // Uma só região do leitor de tela, fora dos ramos: a lista com a contagem, a sobre, ou a página aberta/virada (só
  // "Página N de M": o foco no cabeçalho da página já lê o título).
  const srText =
    page && turn
      ? pageStatus(turn.index, turn.total)
      : view.kind === 'about'
        ? 'Sobre o Beyond.'
        : guide
          ? `${readingTitle(guide.title)}, ${guide.pages.length} páginas.`
          : `Sistemas, ${SYSTEMS_GUIDES.length} guias.`;

  return (
    <section
      ref={sectionRef}
      className={`sys-screen is-${view.kind}`}
      aria-label={guide ? readingTitle(guide.title) : 'Sistemas'}
      onKeyDown={onKeyDown}
      onFocus={(event) => syncHintA(event.target)}
    >
      <h1 className="cs-sr">{heading}</h1>
      <p className="cs-sr" role="status">
        {srText}
      </p>
      {view.kind === 'list' ? (
        guide ? (
          <div className="sys-sections">
            {guideSections(guide).map((section) => {
              const lead = pageCard(section.lead);
              const leadIndex = guide.pages.indexOf(section.lead);
              return (
                <div key={lead.id} className="sys-section">
                  {/* a abertura da seção: um cabeçalho largo (não um item da grade), que também abre a página */}
                  <div className="sys-lead-row" data-cursor-cols="1">
                    <button
                      ref={cardRef(lead.id)}
                      type="button"
                      className="sys-card sys-lead"
                      data-cursor=""
                      data-item={lead.id}
                      data-hint-a="ler"
                      data-lcd-title={lead.lcd.title}
                      data-lcd={lead.lcd.text}
                      aria-label={`${lead.title}, ${readingTitle(lead.plate)}, página ${leadIndex + 1} de ${guide.pages.length}`}
                      onClick={(event) =>
                        openFrom(lead.id, event.currentTarget, { kind: 'page', id: lead.id })
                      }
                    >
                      <SystemsThumb
                        art={section.lead.art}
                        icon={pageIcon(section.lead)}
                        size={64}
                      />
                      <span className="sys-card-text">
                        <small className="sys-tag">
                          <PlateText text={lead.plate} />
                        </small>
                        <b className="sys-lead-title">{lead.title}</b>
                      </span>
                    </button>
                  </div>
                  <ul className="sys-cards" data-cursor-cols="2" aria-label={lead.title}>
                    {section.pages.map((item) => {
                      const card = pageCard(item);
                      const index = guide.pages.indexOf(item);
                      return (
                        <li key={item.id}>
                          <button
                            ref={cardRef(item.id)}
                            type="button"
                            className="sys-card"
                            data-cursor=""
                            data-item={item.id}
                            data-hint-a="ler"
                            data-lcd-title={card.lcd.title}
                            data-lcd={card.lcd.text}
                            aria-label={`${card.title}, ${readingTitle(item.plate)}, página ${index + 1} de ${guide.pages.length}`}
                            onClick={(event) =>
                              openFrom(item.id, event.currentTarget, { kind: 'page', id: item.id })
                            }
                          >
                            <SystemsThumb
                              art={item.art}
                              icon={pageIcon(item)}
                              size={64}
                              {...(index >= 8 ? { loading: 'lazy' as const } : {})}
                            />
                            <span className="sys-card-text">
                              <small className="sys-tag">
                                <PlateText text={item.plate} />
                              </small>
                              <b className="sys-card-title">{card.title}</b>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <ul className="sys-guides" data-cursor-cols="2" aria-label={SYSTEMS_LABELS.index}>
            <li>
              <button
                ref={cardRef(ABOUT)}
                type="button"
                className="sys-card sys-guide"
                data-cursor=""
                data-hint-a="ler"
                data-lcd-title={ABOUT_LCD.title}
                data-lcd={ABOUT_LCD.text}
                aria-label="Sobre o Beyond"
                onClick={(event) => openFrom(ABOUT, event.currentTarget, { kind: 'about' })}
              >
                <SystemsThumb art={SYSTEMS_INTRO.art} size={88} />
                <span className="sys-card-text">
                  <small className="sys-tag">
                    <PlateText text={SYSTEMS_INTRO.plate} />
                  </small>
                  <b className="sys-guide-title">{ABOUT_LCD.title}</b>
                  <span className="sys-guide-summary">{ABOUT_LCD.text}</span>
                </span>
              </button>
            </li>
            {SYSTEMS_GUIDES.map((item) => (
              <li key={item.key}>
                <a
                  ref={cardRef(item.key)}
                  href={item.route}
                  className="sys-card sys-guide"
                  data-hub-parent="/sistemas"
                  data-cursor=""
                  data-hint-a="abrir"
                  data-lcd-title={readingTitle(item.title)}
                  data-lcd={item.summary}
                  onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey)
                      return;
                    rememberScreenItem(INDEX_MEMORY, item.key);
                    screenTransition.request(
                      { kind: 'grow', from: event.currentTarget.getBoundingClientRect() },
                      Date.now(),
                    );
                  }}
                >
                  <SystemsThumb art={item.cover} size={88} />
                  <span className="sys-card-text">
                    <small className="sys-tag">
                      <PlateText text={item.plate} />
                    </small>
                    <b className="sys-guide-title">{readingTitle(item.title)}</b>
                    <span className="sys-guide-summary">{item.summary}</span>
                    <span className="sys-guide-meta">{item.pages.length} páginas</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          {view.kind === 'about' ? (
            <article className="sys-sub sys-page sys-about" aria-label={SYSTEMS_INTRO.title}>
              <div className="sys-flow" data-cursor-cols="reading">
                <SystemsBlock
                  page={{
                    id: ABOUT,
                    plate: SYSTEMS_INTRO.plate,
                    title: SYSTEMS_INTRO.title,
                    art: SYSTEMS_INTRO.art,
                    paragraphs: SYSTEMS_INTRO.paragraphs,
                  }}
                  lcd={ABOUT_LCD}
                  turn={false}
                />
                <SystemsBlock
                  page={SYSTEMS_INTRO.trainer}
                  lcd={{ title: SYSTEMS_INTRO.trainer.title, text: ABOUT_LCD.text }}
                  turn={false}
                  side="right"
                />
              </div>
            </article>
          ) : null}
          {page && turn ? (
            <SystemsReading
              key={page.id}
              page={page}
              counter={pageCounter(turn.index, turn.total)}
              position={{ index: turn.index, total: turn.total }}
              prev={turn.prev}
              next={turn.next}
              onFlip={flip}
            />
          ) : null}
          {/* Alvo do B na sub-tela: encolhe de volta ao cartão (só o leitor de tela o vê). */}
          <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={back}>
            {guide ? `Voltar a ${readingTitle(guide.title)}` : 'Voltar a Sistemas'}
          </button>
        </>
      )}
    </section>
  );
}

/** O índice `/sistemas`: SOBRE O BEYOND e os 3 guias. */
export function SystemsIndexScreen() {
  return <SystemsScreen guide={null} />;
}

/** Um guia (`/sistemas/profissoes`, `/sistemas/progressao`, `/sistemas/treinamentos`): as páginas dele. */
export function SystemsGuideScreen({ guideKey }: { guideKey: SystemsGuideKey }) {
  const guide = SYSTEMS_GUIDES.find((item) => item.key === guideKey) ?? null;
  return <SystemsScreen key={guideKey} guide={guide} />;
}
