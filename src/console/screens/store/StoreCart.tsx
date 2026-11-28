import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  type ChampionStoreCartLine,
  championStoreCartCount,
  championStoreCartHasPriceChanges,
  championStoreCartTotal,
} from '../../../features/store/championStoreCartModel';
import { formatBrl } from '../../../features/store/championStoreCatalog';
import { createActionLatch } from '../../actionLatch';
import { ConfirmBox } from '../../ConfirmBox';
import { DIALOG_GUARD_MS } from '../../dialogGuard';
import { useFrameQueue } from '../../frameQueue';
import { PlateText } from '../../PlateText';
import { sfx } from '../../sfx';
import { focusCursor } from '../../useConsoleInput';
import { StatusStrip, StripCount } from '../collection/StatusStrip';
import {
  type CopyState,
  cartAnnouncement,
  cartLineViews,
  cartSummary,
  copyLabel,
  copyLcd,
  copySpoken,
  nextCursorSku,
  STORE_COPY,
  stepNames,
  storeSpoken,
} from './storeView';

/** Quanto tempo o RESUMO COPIADO fica no botão e no LCD (o de hoje). */
const COPIED_MS = 2200;
/** O NÃO COPIOU fica um pouco mais (dá tempo de ler) e também sai sozinho. */
const FAILED_MS = 4000;

type Control = 'title' | 'dec' | 'inc' | 'remove';

/** O item do cursor numa linha: o mesmo item (título, −, + ou REMOVER) ou, sem ele (linha de 1×), o primeiro. */
function lineControl(line: HTMLElement, control: Control): HTMLElement | null {
  return (
    line.querySelector<HTMLElement>(`[data-ctl="${control}"]`) ??
    line.querySelector<HTMLElement>('[data-cursor]')
  );
}

/** O − e o + em pixel (8 × 8, 2px por pixel): a cor é a do botão. */
function StepIcon({ plus }: { plus: boolean }) {
  return (
    <svg
      className="store-step-icon"
      viewBox="0 0 8 8"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <rect x="1" y="3" width="6" height="2" fill="currentColor" />
      {plus ? <rect x="3" y="1" width="2" height="6" fill="currentColor" /> : null}
    </svg>
  );
}

/**
 * O CARRINHO como sub-tela do console: a faixa (ITENS e TOTAL, sempre), as linhas (título — o item de leitura onde o
 * cursor chega —, preço de cada, PREÇO ATUALIZADO quando o catálogo mudou, − n + ou 1×, subtotal, REMOVER) e o resumo
 * com o aviso global, TOTAL ATUAL, COPIAR RESUMO e ESVAZIAR (pergunta com o cursor no NÃO; o véu pontilhado deixa o
 * carrinho à vista). No celular o resumo vem depois das linhas; no computador é o cartão preso no alto da coluna da
 * direita. O retorno da cópia fica no botão e no LCD (a faixa não muda). Tudo local: o resumo vai para a área de
 * transferência, nada vai para a rede. Quem fala ao leitor de tela é a região única da página (`onStatus`).
 */
export function StoreCart({
  cart,
  onQuantity,
  onRemove,
  onClear,
  onStatus,
  onAsking,
}: {
  cart: readonly ChampionStoreCartLine[];
  onQuantity(sku: string, quantity: number): void;
  onRemove(sku: string): void;
  onClear(): void;
  onStatus(text: string): void;
  /** A pergunta ESVAZIAR abriu ou fechou (a página troca as dicas pelas da pergunta). */
  onAsking?(open: boolean): void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const ditherId = useId();
  // o estado da cópia e o número dela (a segunda cópia igual também é dita ao leitor de tela)
  const [copy, setCopy] = useState<{ state: CopyState; n: number }>({ state: 'idle', n: 0 });
  // a pergunta ESVAZIAR: 0 fechada; cada abertura ganha um número novo (caixa nova)
  const [asking, setAsking] = useState(0);
  // o carrinho atrás da pergunta fica inerte (nada clicável nem focável atrás do diálogo aria-modal). Liga no efeito
  // daqui, que roda depois do efeito da caixa (filha) no mesmo commit — ela já pôs o cursor no NÃO — e desliga no
  // mesmo desenho em que ela fecha (`locked` cai com `asking`: o cursor volta ao ESVAZIAR já sem o inert).
  const [lockedOn, setLockedOn] = useState(false);
  const locked = asking > 0 && lockedOn;
  // o carrinho ainda está na tela? (a cópia termina depois: nada de estado num carrinho que já saiu)
  const mountedRef = useRef(true);
  // A, clique e Enter no mesmo tick em −, + ou REMOVER: só o primeiro vale (um toque = uma unidade)
  const latchRef = useRef(createActionLatch());
  const frames = useFrameQueue();
  // depois que uma linha some, o toque que ainda chega (tecla segura) não age na linha que tomou o lugar dela
  const guardUntilRef = useRef(0);
  // o ESVAZIAR que abriu a pergunta, guardado no clique: o NÃO devolve o cursor a ele (C12; no commit em que a caixa
  // abre o resumo fica `visibility: hidden` e o foco já não está nele)
  const clearRef = useRef<HTMLElement | null>(null);
  // o carrinho atual fora do ciclo do React (a resposta da pergunta lê o daqui, não o de quando ela abriu)
  const cartRef = useRef(cart);
  cartRef.current = cart;
  // a linha e o controle do cursor (para o cursor seguir quando a linha some)
  const cursorRef = useRef<{ sku: string; control: Control } | null>(null);
  // a linha que o − / + / REMOVER daqui acabou de mudar: a fala diz ela antes do carrinho
  const changedRef = useRef<{ sku: string; title: string } | null>(null);

  const lines = cartLineViews(cart);
  const skus = lines.map((line) => line.sku);
  const skuKey = skus.join('\n');
  const changed = championStoreCartHasPriceChanges(cart);
  const total = formatBrl(championStoreCartTotal(cart));
  const count = championStoreCartCount(cart);

  // O cursor numa linha que sumiu (REMOVER, − até zero, outra aba): a seguinte, a anterior ou COPIAR RESUMO.
  const skusRef = useRef(skus);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a lista de linhas (skuKey) é o gatilho
  useLayoutEffect(() => {
    const before = skusRef.current;
    skusRef.current = skus;
    const at = cursorRef.current;
    const root = rootRef.current;
    if (!at || !root || skus.includes(at.sku)) return;
    const screen = root.closest<HTMLElement>('#console-screen');
    if (!screen) return;
    const next = nextCursorSku(before, skus, at.sku);
    const line = next
      ? Array.from(root.querySelectorAll<HTMLElement>('li[data-sku]')).find(
          (candidate) => candidate.dataset.sku === next,
        )
      : undefined;
    const target = line
      ? lineControl(line, at.control)
      : root.querySelector<HTMLElement>('[data-ctl="copy"]');
    cursorRef.current = null;
    if (!target) return;
    guardUntilRef.current = performance.now() + DIALOG_GUARD_MS;
    focusCursor(screen, target);
  }, [skuKey]);

  // Cada mudança do carrinho vai ao leitor de tela (não na abertura: a página já diz o carrinho); a linha mudada aqui
  // vem antes ("XP em Dobro: 4. Carrinho com …").
  const announcedRef = useRef(cartAnnouncement(cart));
  useEffect(() => {
    const text = cartAnnouncement(cart);
    if (text === announcedRef.current) return;
    announcedRef.current = text;
    const changed = changedRef.current;
    changedRef.current = null;
    const line = changed ? cart.find((entry) => entry.sku === changed.sku) : undefined;
    const head = changed
      ? `${storeSpoken(changed.title)}: ${line ? line.quantity : 'fora do carrinho'}. `
      : '';
    onStatus(`${head}${text}`);
  }, [cart, onStatus]);

  // RESUMO COPIADO volta a COPIAR RESUMO em 2,2 s; o erro, em 4 s. Cada cópia nova recomeça a conta.
  useEffect(() => {
    if (copy.state === 'idle') return;
    const timer = window.setTimeout(
      () => setCopy({ state: 'idle', n: copy.n }),
      copy.state === 'copied' ? COPIED_MS : FAILED_MS,
    );
    return () => window.clearTimeout(timer);
  }, [copy]);

  // a página troca as dicas pelas da pergunta; ao sair (o carrinho esvaziou), a pergunta não fica marcada
  useEffect(() => {
    onAsking?.(asking > 0);
    return () => onAsking?.(false);
  }, [asking, onAsking]);

  // o inert liga depois do efeito da caixa (filha: o React roda o efeito dela antes deste, no mesmo commit)
  useEffect(() => {
    setLockedOn(asking > 0);
  }, [asking]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // A caixa nasce no pé do resumo, por cima das ações. No celular (o resumo em fluxo, depois das linhas) as ações descem
  // até o pé da tela antes de ela abrir: a caixa cabe inteira à vista, nunca passa da borda de cima. No computador o
  // cartão do resumo é preso no alto e a caixa toma o lugar dele. (Rolagem, não empurrão: exceção consciente, code-r1 #3.)
  useLayoutEffect(() => {
    if (!asking) return;
    const foot = rootRef.current?.querySelector<HTMLElement>('.store-cart-foot');
    const actions = foot?.querySelector<HTMLElement>('.store-cart-actions');
    if (!foot || !actions || getComputedStyle(foot).position === 'sticky') return;
    actions.scrollIntoView({ block: 'end' });
  }, [asking]);

  /** Um toque, uma ação: a trava abre no próximo quadro; a linha que acabou de tomar o lugar de outra espera. */
  const act = (run: () => void) => {
    const latch = latchRef.current;
    if (performance.now() < guardUntilRef.current || !latch.enter()) return;
    frames.frame(() => latch.leave());
    run();
  };

  // a linha e o controle onde o cursor está (o foco que entra em qualquer item do carrinho); em layout effect: a página
  // põe o cursor no título da 1ª linha no layout effect dela, logo depois deste
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const line = target?.closest<HTMLElement>('li[data-sku]');
      const control = target?.dataset.ctl as Control | undefined;
      cursorRef.current = line?.dataset.sku && control ? { sku: line.dataset.sku, control } : null;
    };
    root.addEventListener('focusin', onFocusIn);
    return () => root.removeEventListener('focusin', onFocusIn);
  }, []);

  const copySummary = () =>
    act(() => {
      const summary = cartSummary(cartRef.current);
      const n = copy.n + 1;
      const done = (state: Exclude<CopyState, 'idle'>) => {
        // a área de transferência respondeu depois de o carrinho sair (B, esvaziou): nada a mostrar nem a dizer
        if (!mountedRef.current) return;
        sfx.play(state === 'copied' ? 'select' : 'error');
        setCopy({ state, n });
        // a mesma frase duas vezes seguidas também é dita: a região esvazia agora e recebe a frase no quadro seguinte
        onStatus('');
        frames.frame(() => {
          if (mountedRef.current) onStatus(copySpoken(state));
        });
      };
      const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
      if (!clipboard || typeof clipboard.writeText !== 'function') {
        done('failed');
        return;
      }
      setCopy({ state: 'idle', n: copy.n });
      try {
        clipboard.writeText(summary).then(
          () => done('copied'),
          () => done('failed'),
        );
      } catch {
        // navegador que recusa na hora (sem promessa): o mesmo recado, sem exceção
        done('failed');
      }
    });

  const copyInfo = copyLcd(copy.state);

  return (
    <div ref={rootRef} className={`store-cart-body${asking ? ' is-asking' : ''}`}>
      {/* a faixa diz sempre ITENS e TOTAL (nunca um recado no lugar deles, nunca presa) */}
      <StatusStrip
        kind="store"
        message=""
        error={false}
        counters={
          <>
            <StripCount label="ITENS" value={count} />
            <StripCount label="TOTAL" value={total} end />
          </>
        }
      />
      <ul
        className="store-cart-lines"
        data-cursor-cols="reading"
        aria-label="Itens do carrinho"
        inert={locked}
      >
        {lines.map((line) => {
          // os nomes falados: o "·" do título vira vírgula
          const spoken = storeSpoken(line.title);
          const names = stepNames({ ...line, title: spoken });
          return (
            <li key={line.sku} className="store-line" data-sku={line.sku}>
              {/* o item de leitura da linha: o carrinho abre com o cursor aqui (nunca num controle que remove) */}
              <b
                className="store-line-title store-read"
                tabIndex={-1}
                data-cursor=""
                data-ctl="title"
                data-lcd-title={line.title}
                data-lcd={`${line.quantity} × ${line.unit}: ${line.subtotal}.`}
              >
                {line.title}
              </b>
              <span className="store-line-unit">{line.unit}</span>
              <b className="store-line-subtotal">{line.subtotal}</b>
              {line.priceWas ? (
                <p className="store-line-was">
                  <span className="store-line-was-plate">
                    <PlateText text="PREÇO ATUALIZADO" />
                  </span>{' '}
                  <span className="store-line-was-value">antes {line.priceWas}</span>
                </p>
              ) : null}
              <fieldset className="store-line-controls">
                <legend className="cs-sr">Quantidade de {spoken}</legend>
                {line.single ? (
                  <span className="store-line-single">
                    {/* o leitor ouve "quantidade 1", não "1 vezes" */}
                    <span aria-hidden="true">1×</span>
                    <span className="cs-sr">quantidade 1</span>
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      className="store-step"
                      data-cursor=""
                      data-ctl="dec"
                      data-sfx=""
                      data-hint-a="−1"
                      data-lcd-title={line.title}
                      data-lcd={line.quantity === 1 ? 'Tira do carrinho.' : 'Uma unidade a menos.'}
                      aria-label={names.dec}
                      onClick={() =>
                        act(() => {
                          sfx.play('select');
                          changedRef.current = { sku: line.sku, title: line.title };
                          onQuantity(line.sku, line.quantity - 1);
                        })
                      }
                    >
                      <StepIcon plus={false} />
                    </button>
                    <b className="store-line-qty">{line.quantity}</b>
                    <button
                      type="button"
                      className={`store-step${line.canIncrease ? '' : ' is-off'}`}
                      data-cursor=""
                      data-ctl="inc"
                      data-sfx=""
                      // no máximo o + está apagado: verbo vazio (as dicas não dizem "✚ ler" nem prometem o A, C17)
                      data-hint-a={line.canIncrease ? '+1' : ''}
                      data-lcd-title={line.title}
                      data-lcd={line.canIncrease ? 'Uma unidade a mais.' : 'Já está no máximo.'}
                      aria-label={names.inc}
                      aria-disabled={line.canIncrease ? undefined : 'true'}
                      onClick={() => {
                        if (!line.canIncrease) {
                          sfx.play('error');
                          return;
                        }
                        act(() => {
                          sfx.play('select');
                          changedRef.current = { sku: line.sku, title: line.title };
                          onQuantity(line.sku, line.quantity + 1);
                        });
                      }}
                    >
                      <StepIcon plus />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="store-line-remove"
                  data-cursor=""
                  data-ctl="remove"
                  data-sfx=""
                  data-hint-a="remover"
                  data-lcd-title={line.title}
                  data-lcd="Tira do carrinho."
                  aria-label={`Remover ${spoken}`}
                  onClick={() =>
                    act(() => {
                      sfx.play('back');
                      changedRef.current = { sku: line.sku, title: line.title };
                      onRemove(line.sku);
                    })
                  }
                >
                  REMOVER
                </button>
              </fieldset>
            </li>
          );
        })}
      </ul>
      {/* o resumo: no celular logo depois das linhas, em fluxo; no computador, o cartão preso no alto da coluna */}
      <div className="store-cart-foot">
        {changed ? (
          <p className="store-cart-warn" inert={locked}>
            {STORE_COPY.priceChanged}
          </p>
        ) : null}
        <p className="store-cart-total" inert={locked}>
          <span className="store-cart-total-plate">TOTAL ATUAL</span>
          <b className="store-cart-total-value">{total}</b>
        </p>
        <div className="store-cart-actions" data-cursor-cols="2" inert={locked}>
          <button
            type="button"
            className={`store-cart-action store-cart-copy is-${copy.state}`}
            data-cursor=""
            data-ctl="copy"
            data-sfx=""
            data-hint-a="copiar"
            data-lcd-title={copyInfo.title}
            data-lcd={copyInfo.text}
            onClick={copySummary}
          >
            <PlateText text={copyLabel(copy.state)} />
          </button>
          <button
            type="button"
            className="store-cart-action store-cart-clear"
            data-cursor=""
            data-ctl="clear"
            data-hint-a="esvaziar"
            data-lcd-title="ESVAZIAR"
            data-lcd="Tira tudo (pergunta antes)."
            onClick={(event) => {
              clearRef.current = event.currentTarget;
              act(() => setAsking((n) => n + 1));
            }}
          >
            ESVAZIAR
          </button>
        </div>
        {asking ? (
          // uma caixa só, por cima do resumo inteiro (no pc, no lugar do cartão; no celular, no pé, sobre as ações):
          // a pergunta no alto e SIM/NÃO lado a lado embaixo
          <ConfirmBox
            key={asking}
            // esvaziar não se desfaz: o cursor começa no NÃO
            defaultNo
            question="Esvaziar o carrinho?"
            returnTo={() => clearRef.current}
            onAnswer={(yes) => {
              setAsking(0);
              // o carrinho já vazio (outra aba esvaziou) não tem o que esvaziar
              if (yes && cartRef.current.length > 0) onClear();
            }}
          />
        ) : null}
      </div>
      <p className="store-cart-note" inert={locked}>
        {STORE_COPY.checkoutNote}
      </p>
      {asking ? (
        // ESVAZIAR?: o véu pontilhado de pixel (2 × 2, metade dos pontos na cor da noite) cobre a loja inteira atrás da
        // pergunta e deixa o carrinho à vista; ele mede a própria loja (inset 0), não estica a rolagem
        <svg className="store-cart-veil" aria-hidden="true" focusable="false">
          <defs>
            <pattern id={ditherId} width="4" height="4" patternUnits="userSpaceOnUse">
              <rect width="2" height="2" />
              <rect x="2" y="2" width="2" height="2" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${ditherId})`} />
        </svg>
      ) : null}
    </div>
  );
}
