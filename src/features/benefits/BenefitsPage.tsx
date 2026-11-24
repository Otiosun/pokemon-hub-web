import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useConsoleChrome, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { readScreenItem, rememberScreenItem } from '../../console/screenMemory';
import { DetailCard, revealDetailCursor } from '../../console/screens/DetailCard';
import { ScreenState } from '../../console/screens/ScreenState';
import {
  type BenefitRow,
  benefitCounts,
  benefitRows,
  benefitsAnnouncement,
  benefitsStatePlate,
} from '../../console/screens/benefits/benefitsView';
import { StatusStrip, StripCount } from '../../console/screens/collection/StatusStrip';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import { getOwnBenefits, type OwnBenefitsResult } from '../../player-api/playerPortalBenefitsClient';
import '../../console/screens/collection/owned-parts.css';
import '../../console/screens/benefits/benefits-screen.css';

type BenefitsState = { status: 'loading' } | OwnBenefitsResult;

/** Memória da tela (Ruling 1): o benefício aberto, para o cursor voltar à linha dele. */
const SCREEN = 'benefits';
const LCD_TEXT =
  'As vantagens que realmente pertencem ao seu treinador, consultadas diretamente no registro oficial.';
const NOTE =
  'O status de cada vantagem é confirmado pela API do jogo. Benefícios expirados ou revogados permanecem visíveis.';
const LIST_HINTS = consoleHints(['✚', 'escolher'], ['A', 'ver'], ['B', 'voltar']);
const BACK_HINTS = consoleHints(['B', 'voltar']);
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

/** A arte do benefício: a da Champion Store (recortada) ou o Lucky Egg de pixel. */
function BenefitArt({ row }: { row: BenefitRow }) {
  const banner = !row.art.endsWith('.png');
  return (
    <img
      className={banner ? 'benefit-art is-banner' : 'benefit-art'}
      src={row.art}
      alt=""
      width={banner ? 160 : 64}
      height={banner ? 68 : 64}
      decoding="async"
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
  const [openKey, setOpenKey] = useState<string | null>(null);
  const route = useConsoleRoute();
  const sectionRef = useRef<HTMLElement>(null);
  // A rolagem da lista quando o benefício abriu: volta junto com o cursor (a sub-tela abre no topo).
  const listTopRef = useRef(0);
  // Benefício que acabou de fechar: o cursor volta à linha dele e o cartão encolhe até ela.
  const returningRef = useRef<string | null>(null);
  const enteredRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const result = await getOwnBenefits();
      if (mounted) setState(result);
    };
    void load();
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        setNow(Date.now());
        void load();
      }
    };
    const clockInterval = window.setInterval(() => setNow(Date.now()), 15_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      mounted = false;
      window.clearInterval(clockInterval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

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
    if (!onBenefitsRoute || !ready || !hasRows || enteredRef.current) return;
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
      requestAnimationFrame(() => shrinkTo(null));
      return;
    }
    focusCursor(screen, row);
    requestAnimationFrame(() => shrinkTo(row.getBoundingClientRect()));
  }, [view]);

  const openBenefit = (row: BenefitRow, anchor: HTMLElement) => {
    listTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(SCREEN, row.key);
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setOpenKey(row.key);
  };

  const closeBenefit = () => {
    returningRef.current = openKey;
    screenTransition.request({ kind: 'shrink' }, Date.now());
    setOpenKey(null);
  };

  // O benefício sumiu numa recarga: a chave sai (a lista já está na tela).
  useEffect(() => {
    if (openKey && ready && !openRow) setOpenKey(null);
  }, [openKey, ready, openRow]);

  const detailLcd = openRow ? { title: openRow.name, text: rowLcd(openRow) } : null;
  const moreBelow = useScreenMore(sectionRef, `${view}|${state.status}|${rows.length}`);
  useConsoleChrome({
    title: 'BENEFÍCIOS',
    green: 'BENEF',
    hints: view === 'list' && hasRows ? LIST_HINTS : BACK_HINTS,
    lcd: view === 'benefit' && detailLcd ? detailLcd : { title: 'BENEFÍCIOS', text: LCD_TEXT },
    minis: ready ? { left: `ATIVOS ${activeCount}` } : {},
    more: moreBelow,
    ...(view === 'benefit' ? { subview: 'benefit' } : {}),
  });

  // Uma só região do leitor de tela, fora dos ramos: o estado da tela ou "{n} ativos de {t}" — que muda só quando
  // um estado muda, nunca com o tique do relógio.
  const srText = statePlate ? (statePlate.lines[0] ?? '') : benefitsAnnouncement(rows);

  return (
    <section
      ref={sectionRef}
      className={`benefits-screen${statePlate ? ' is-state' : ''}${view === 'benefit' ? ' is-benefit' : ''}`}
      aria-label="Benefícios"
    >
      <h1 className="cs-sr">Meus Benefícios</h1>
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
              art={<BenefitArt row={openRow} />}
              name={openRow.name}
              pill={{ label: openRow.statusLabel, tone: PILL_TONE[openRow.state] }}
              facts={[
                { term: 'Registrado em', value: openRow.registered },
                { term: 'Validade', value: openRow.validity },
                { term: 'Tempo restante', value: openRow.remaining },
              ]}
              lines={[openRow.description]}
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
                      onPress: () => window.location.reload(),
                    },
                  }
                : {})}
            />
          ) : (
            <>
              <StatusStrip
                kind="benefits"
                message=""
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
                      <span className={`benefit-pill is-${PILL_TONE[row.state]}`}>{row.statusLabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="benefits-note">{NOTE}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
