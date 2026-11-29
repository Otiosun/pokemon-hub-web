import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useConsoleChrome, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { PlateText } from '../../console/PlateText';
import { RotomDialog } from '../../console/RotomDialog';
import { createLatestRequestGate, useRefreshOnReturn, useVisibleClock } from '../../console/refreshGate';
import { readScreenItem, rememberScreenItem } from '../../console/screenMemory';
import {
  type BenefitRow,
  benefitCounts,
  benefitFacts,
  benefitLines,
  benefitRows,
  benefitsAnnouncement,
  benefitsStatePlate,
} from '../../console/screens/benefits/benefitsView';
import { StatusStrip, StripCount } from '../../console/screens/collection/StatusStrip';
import { DetailCard, revealDetailCursor } from '../../console/screens/DetailCard';
import { ScreenState } from '../../console/screens/ScreenState';
import { useDetailSubview } from '../../console/screens/useDetailSubview';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import {
  getOwnBenefits,
  type OwnBenefitsResult,
} from '../../player-api/playerPortalBenefitsClient';
import '../../console/screens/collection/owned-parts.css';
import '../../console/screens/benefits/benefits-screen.css';

type BenefitsState = { status: 'loading' } | OwnBenefitsResult;

/** Memória da tela (Ruling 1): o benefício aberto, para o cursor voltar à linha dele. */
const SCREEN = 'benefits';
const LCD_TEXT =
  'As vantagens que realmente pertencem ao seu treinador, consultadas diretamente no registro oficial.';
/** A nota do fim, dita pelo Rotom (G8): na voz do console, sem jargão de sistema. */
const NOTE = [
  'O estado de cada vantagem vem do registro oficial do jogo.',
  'As expiradas e as retiradas continuam aqui, para você consultar.',
];
const LIST_HINTS = consoleHints(['✚', 'escolher'], ['A', 'ver'], ['B', 'voltar']);
const BACK_HINTS = consoleHints(['B', 'voltar']);
const RETRY_HINTS = consoleHints(['A', 'tentar de novo'], ['B', 'voltar']);
/** O benefício aberto sumiu numa recarga: a lista volta com este recado por uns segundos (G13). */
const VANISHED = 'Esse benefício não está mais na lista.';
const NOTICE_MS = 4000;
const PILL_TONE = { active: 'on', expired: 'off', revoked: 'error' } as const;

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

function isBenefitsRoute(route: string | null): boolean {
  if (!route) return false;
  return route.split(/[?#]/)[0]?.replace(/\/$/, '') === '/jornada/beneficios';
}

/** Linha da lista pela chave do benefício (vem do motor: procurada sem montar seletor com ela). */
function rowByKey(root: HTMLElement | null, key: string): HTMLElement | null {
  if (!root) return null;
  for (const row of root.querySelectorAll<HTMLElement>('.benefit-row[data-item]')) {
    if (row.dataset.item === key) return row;
  }
  return null;
}

/** O resumo do LCD: ativo, o tempo restante (ATIVO · 6 dias · 23 h); fora de uso, o modelo (o resto já diz). */
function rowLcd(row: BenefitRow): string {
  return `${row.statusLabel} · ${row.state === 'active' ? row.remaining : row.modelLabel}`;
}

/** A arte da Champion Store (faixa) — a outra, em .png, é o ovo genérico de pixel. */
function isBannerArt(src: string): boolean {
  return !src.endsWith('.png');
}

/**
 * A arte do benefício: a da Champion Store ou o Lucky Egg de pixel. Na linha, a miniatura leve de 88 × 88 (G21);
 * no detalhe, a arte inteira (carregada só quando o detalhe abre).
 */
function BenefitArt({ row, detail = false }: { row: BenefitRow; detail?: boolean }) {
  const src = detail ? row.art : row.thumb;
  const banner = isBannerArt(src);
  return (
    <img
      className={banner ? 'benefit-art is-banner' : 'benefit-art'}
      src={src}
      alt=""
      width={banner ? (detail ? 160 : 88) : 64}
      height={banner ? (detail ? 68 : 88) : 64}
      decoding="async"
      loading={detail ? 'lazy' : undefined}
    />
  );
}

/**
 * Benefícios como a tela BENEF do console (protótipo SCREENS.benefits + detail): a faixa com ATIVOS e REGISTRADOS,
 * a lista de linhas com cursor e a pílula de estado; A abre o benefício (o cartão cresce da linha) e B encolhe de
 * volta, com o cursor na linha. O relógio de 15 s vira ATIVO em EXPIRADO sem recarregar.
 */
export function BenefitsPage() {
  const [state, setState] = useState<BenefitsState>({ status: 'loading' });
  const [now, setNow] = useState(() => Date.now());
  const route = useConsoleRoute();
  const sectionRef = useRef<HTMLElement>(null);
  // A rolagem da lista quando o benefício abriu: volta junto com o cursor (a sub-tela abre no topo).
  const listTopRef = useRef(0);
  // Benefício que acabou de fechar: o cursor volta à linha dele e o cartão encolhe até ela.
  const returningRef = useRef<string | null>(null);
  const enteredRef = useRef(false);

  // A consulta: `fresh` volta à tela CONSULTANDO (a primeira e o TENTAR NOVAMENTE, G15 — sem recarregar a página);
  // `keep` consulta por baixo da lista ao voltar à página.
  const [latestRequest] = useState(createLatestRequestGate);
  const load = useCallback(
    async (mode: 'fresh' | 'keep') => {
      const isCurrent = latestRequest.begin();
      if (mode === 'fresh') setState({ status: 'loading' });
      const result = await getOwnBenefits();
      if (isCurrent()) setState(result);
    },
    [latestRequest],
  );
  useEffect(() => {
    void load('fresh');
    return () => {
      latestRequest.invalidate();
    };
  }, [latestRequest, load]);
  // focus e visibilitychange chegam juntos ao voltar à página: uma consulta só (G19)
  useRefreshOnReturn(() => {
    setNow(Date.now());
    void load('keep');
  });
  // o relógio de 15 s só bate com a aba visível (G19)
  useVisibleClock(15_000, () => setNow(Date.now()));

  // O recado passageiro da faixa (o benefício que sumiu, G13): some sozinho depois de uns segundos.
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // o benefício aberto: zera na mesma pintura em que a lista recarrega indisponível (B9, B10)
  const { openKey, open: setOpenKey, close: clearOpenKey } = useDetailSubview(state.status);
  const rows = useMemo(
    () => (state.status === 'authenticated' ? benefitRows(state.benefits, now) : []),
    [state, now],
  );
  const counts = benefitCounts(rows);
  const activeCount = Number(counts.active);
  const ready = state.status === 'authenticated';
  // Uma recarga pode tirar o benefício aberto da lista: a tela volta à lista.
  const openRow = openKey ? (rows.find((row) => row.key === openKey) ?? null) : null;
  const view: 'list' | 'benefit' = ready && openRow ? 'benefit' : 'list';
  const stateKind =
    state.status === 'authenticated' ? (rows.length === 0 ? 'empty' : null) : state.status;
  const statePlate = stateKind ? benefitsStatePlate(stateKind) : null;

  // Entrando nos Benefícios: o cursor começa na primeira linha (um quadro depois: a casca volta a tela ao topo e
  // recomeça o cursor no efeito da troca de rota).
  const onBenefitsRoute = isBenefitsRoute(route);
  const hasRows = rows.length > 0;
  useEffect(() => {
    // saindo dos Benefícios, a entrada zera: voltando, o cursor recomeça na primeira linha (B7)
    if (!onBenefitsRoute) {
      enteredRef.current = false;
      return;
    }
    if (!ready || !hasRows || enteredRef.current) return;
    const frame = requestAnimationFrame(() => {
      enteredRef.current = true;
      const screen = consoleScreen();
      const first = sectionRef.current?.querySelector<HTMLElement>('.benefit-row[data-cursor]');
      if (!screen) return;
      // a caixa do Rotom do CONSULTANDO rolou a tela até ela: a lista começa no topo, com a faixa à vista
      screen.scrollTop = 0;
      if (first) focusCursor(screen, first, { scroll: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [onBenefitsRoute, ready, hasRows]);

  // Troca entre a lista e o benefício, antes da pintura: o benefício abre no topo com o cursor na caixa do Rotom
  // (rolando só o que falta para ela aparecer no celular baixo); a volta devolve a rolagem da lista, o cursor à
  // linha e diz à casca até onde o cartão encolhe (um quadro depois: a peça do encolher nasce no efeito da troca).
  const previousViewRef = useRef(view);
  useLayoutEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    const screen = consoleScreen();
    if (!screen) return;
    if (view === 'benefit') {
      screen.scrollTop = 0;
      const talk = sectionRef.current?.querySelector<HTMLElement>('.benefit-detail [data-cursor]');
      if (talk) {
        focusCursor(screen, talk, { scroll: false });
        revealDetailCursor(screen, talk);
      } else screen.focus({ preventScroll: true });
      return;
    }
    screen.scrollTop = listTopRef.current;
    const key = returningRef.current ?? readScreenItem(SCREEN);
    returningRef.current = null;
    const row = key ? rowByKey(sectionRef.current, key) : null;
    if (!row) {
      // o benefício sumiu (G13): o cursor vai à primeira linha, nunca ao vazio
      const first = sectionRef.current?.querySelector<HTMLElement>('.benefit-row[data-cursor]');
      if (first) focusCursor(screen, first);
      requestAnimationFrame(() => shrinkTo(null));
      return;
    }
    focusCursor(screen, row);
    requestAnimationFrame(() => shrinkTo(row.getBoundingClientRect()));
  }, [view]);

  const openBenefit = (row: BenefitRow, anchor: HTMLElement) => {
    setNotice(null);
    listTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(SCREEN, row.key);
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setOpenKey(row.key);
  };

  const closeBenefit = () => {
    returningRef.current = openKey;
    screenTransition.request({ kind: 'shrink' }, Date.now());
    clearOpenKey();
  };

  // O benefício sumiu numa recarga: a chave sai e a lista volta com o recado (G13). Uma recarga que falhou (sem
  // sessão, indisponível) tira a chave no próprio useDetailSubview (code-r1 M3, B10).
  useEffect(() => {
    if (openKey && ready && !openRow) {
      clearOpenKey();
      setNotice(VANISHED);
    }
  }, [openKey, ready, openRow, clearOpenKey]);

  const detailLcd = openRow ? { title: openRow.name, text: rowLcd(openRow) } : null;
  const moreBelow = useScreenMore(
    sectionRef,
    `${view}|${state.status}|${rows.length}|${notice ?? ''}`,
  );
  const canRetry = state.status === 'unavailable';
  useConsoleChrome({
    title: 'BENEFÍCIOS',
    green: 'BENEF',
    hints: view === 'list' && hasRows ? LIST_HINTS : canRetry ? RETRY_HINTS : BACK_HINTS,
    lcd: view === 'benefit' && detailLcd ? detailLcd : { title: 'BENEFÍCIOS', text: LCD_TEXT },
    // o mini da direita com o que é da tela (R9): o total registrado da faixa
    minis: ready ? { left: `ATIVOS ${activeCount}`, right: `TOTAL ${counts.total}` } : {},
    more: moreBelow,
    ...(view === 'benefit' ? { subview: 'benefit' } : {}),
  });

  // Uma só região do leitor de tela, fora dos ramos (G16: a fala do Rotom do estado não tem região própria): o estado
  // (placa e frases), o benefício aberto com o contexto dele (G17), o recado passageiro ou "{n} ativos de {t}" — que
  // muda só quando um estado muda, nunca com o tique do relógio.
  const srText = statePlate
    ? `${statePlate.plate}. ${statePlate.lines.join(' ')}`
    : view === 'benefit' && openRow
      ? `${openRow.name}, ${openRow.modelLabel}, ${openRow.statusLabel}.`
      : (notice ?? benefitsAnnouncement(rows));

  return (
    <section
      ref={sectionRef}
      className={`benefits-screen${statePlate ? ' is-state' : ''}${view === 'benefit' ? ' is-benefit' : ''}`}
      aria-label="Benefícios"
    >
      <h1 className="cs-sr">BENEFÍCIOS</h1>
      <p className="cs-sr" role="status">
        {srText}
      </p>
      {view === 'benefit' && openRow && detailLcd ? (
        <>
          <div className="cs-detail benefit-detail">
            {/* com o cursor na fala, o LCD nomeia o benefício (e não "A completa a fala.") */}
            <DetailCard
              lcd={detailLcd}
              category={openRow.modelLabel}
              art={<BenefitArt row={openRow} detail />}
              genericArt={!isBannerArt(openRow.art)}
              name={openRow.name}
              pill={{ label: openRow.statusLabel, tone: PILL_TONE[openRow.state] }}
              facts={benefitFacts(openRow)}
              lines={benefitLines(openRow)}
            />
          </div>
          {/* Alvo do B no benefício: encolhe de volta à linha (só o leitor de tela o vê). */}
          <button
            type="button"
            className="cs-sr"
            tabIndex={-1}
            data-console-back=""
            onClick={closeBenefit}
          >
            Voltar aos Benefícios
          </button>
        </>
      ) : (
        <>
          <a href="/jornada" data-nav-mode="up" data-console-back className="cs-sr" tabIndex={-1}>
            VOLTAR À JORNADA
          </a>
          {statePlate ? (
            <ScreenState
              plate={statePlate.plate}
              mark={statePlate.mark}
              lines={statePlate.lines}
              {...(state.status === 'unavailable'
                ? {
                    action: {
                      label: 'TENTAR NOVAMENTE',
                      lcd: 'Consulta o registro de novo.',
                      // tenta de novo sem recarregar a página: volta a CONSULTANDO (G15)
                      onPress: () => void load('fresh'),
                    },
                  }
                : {})}
            />
          ) : (
            <>
              <StatusStrip
                kind="benefits"
                message={notice ?? ''}
                error={false}
                counters={
                  <>
                    <StripCount label="ATIVOS" value={counts.active} />
                    <StripCount label="REGISTRADOS" value={counts.total} end />
                  </>
                }
              />
              <ul className="benefits-list" data-cursor-cols="1">
                {rows.map((row) => (
                  <li key={row.key}>
                    <button
                      type="button"
                      className={`benefit-row is-${row.state}`}
                      data-cursor=""
                      data-item={row.key}
                      data-lcd-title={row.name}
                      data-lcd={rowLcd(row)}
                      aria-label={`${row.name}, ${row.modelLabel}, ${row.statusLabel}`}
                      onClick={(event) => openBenefit(row, event.currentTarget)}
                    >
                      <span className="benefit-row-art" aria-hidden="true">
                        <BenefitArt row={row} />
                      </span>
                      <span className="benefit-row-main">
                        <b className="benefit-row-name">{row.name}</b>
                        <small className="benefit-row-model">{row.modelLabel}</small>
                      </span>
                      <span className={`benefit-pill is-${PILL_TONE[row.state]}`}>
                        <PlateText text={row.statusLabel} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {/* a nota do fim é uma fala do Rotom (G8); quem fala ao leitor de tela é a região da página */}
              <div className="benefits-note">
                <RotomDialog
                  lines={NOTE}
                  announce={false}
                  lcd={{ title: 'BENEFÍCIOS', text: NOTE[0] ?? '' }}
                />
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
