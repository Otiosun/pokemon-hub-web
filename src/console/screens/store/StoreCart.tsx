import { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { PlateText } from '../../PlateText';
import { sfx } from '../../sfx';
import { focusCursor } from '../../useConsoleInput';
import { useStickyHeads } from '../../useStickyHeads';
import { StatusStrip, StripCount } from '../collection/StatusStrip';
import {
  type CopyState,
  cartAnnouncement,
  cartLineViews,
  cartSummary,
  copyLabel,
  nextCursorSku,
  STORE_COPY,
} from './storeView';

/** Quanto tempo o RESUMO COPIADO fica no botão e na faixa (o de hoje). */
const COPIED_MS = 2200;
/** O NÃO FOI POSSÍVEL COPIAR fica um pouco mais (dá tempo de ler) e também sai sozinho. */
const FAILED_MS = 4000;

type Control = 'dec' | 'inc' | 'remove';

/** O item do cursor numa linha: o mesmo controle (−, + ou REMOVER) ou, sem ele (linha de 1×), o primeiro da linha. */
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
 * O CARRINHO como sub-tela do console: a faixa (ITENS, e o recado da cópia), as linhas (título, preço de cada,
 * PREÇO ATUALIZADO quando o catálogo mudou, − n + ou 1×, subtotal, REMOVER) e o pé preso com o aviso global,
 * TOTAL ATUAL, COPIAR RESUMO e ESVAZIAR (pergunta com o cursor no NÃO). A nota do atendimento fica abaixo das ações.
 * Tudo local: o resumo vai para a área de transferência, nada vai para a rede. Quem fala ao leitor de tela é a região
 * única da página (`onStatus`).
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
  // o estado da cópia e o número dela (a segunda cópia igual também é dita ao leitor de tela)
  const [copy, setCopy] = useState<{ state: CopyState; n: number }>({ state: 'idle', n: 0 });
  // a pergunta ESVAZIAR: 0 fechada; cada abertura ganha um número novo (caixa nova)
  const [asking, setAsking] = useState(0);
  // A, clique e Enter no mesmo tick em −, + ou REMOVER: só o primeiro vale (um toque = uma unidade)
  const latchRef = useRef(createActionLatch());
  // depois que uma linha some, o toque que ainda chega (tecla segura) não age na linha que tomou o lugar dela
  const guardUntilRef = useRef(0);
  // o carrinho atual fora do ciclo do React (a resposta da pergunta lê o daqui, não o de quando ela abriu)
  const cartRef = useRef(cart);
  cartRef.current = cart;
  // a linha e o controle do cursor (para o cursor seguir quando a linha some)
  const cursorRef = useRef<{ sku: string; control: Control } | null>(null);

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

  // Cada mudança do carrinho vai ao leitor de tela (não na abertura: a página já diz o carrinho).
  const announcedRef = useRef(cartAnnouncement(cart));
  useEffect(() => {
    const text = cartAnnouncement(cart);
    if (text === announcedRef.current) return;
    announcedRef.current = text;
    onStatus(text);
  }, [cart, onStatus]);

  // RESUMO COPIADO volta a COPIAR RESUMO em 2,2 s; o erro, em 4 s (a faixa presa do recado sai junto). Cada cópia
  // nova recomeça a conta.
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

  // A pergunta nasce logo acima das ações. Com o pé solto (tela baixa), as ações descem até o pé da tela antes de ela
  // abrir: a pergunta cabe inteira acima delas, nunca passa da borda de cima (com o pé preso, elas já estão lá).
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
    requestAnimationFrame(() => latch.leave());
    run();
  };

  // a linha e o controle onde o cursor está (o foco que entra em qualquer item do carrinho)
  useEffect(() => {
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
        sfx.play(state === 'copied' ? 'select' : 'error');
        setCopy({ state, n });
        // a mesma frase duas vezes seguidas não muda a região: a cópia de número par ganha um espaço invisível no fim
        onStatus(`${copyLabel(state)}${n % 2 === 0 ? ' ' : ''}`);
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

  const message = copy.state === 'idle' ? '' : copyLabel(copy.state);
  // a faixa com o recado fica presa no alto como as cabeças presas das outras telas
  useStickyHeads(rootRef, message);

  return (
    <div ref={rootRef} className={`store-cart-body${asking ? ' is-asking' : ''}`}>
      <StatusStrip
        kind="store"
        message={message}
        error={copy.state === 'failed'}
        counters={
          <>
            <StripCount label="ITENS" value={count} />
            <StripCount label="TOTAL" value={total} end />
          </>
        }
      />
      <ul className="store-cart-lines" data-cursor-cols="reading" aria-label="Itens do carrinho">
        {lines.map((line) => (
          <li key={line.sku} className="store-line" data-sku={line.sku}>
            <b className="store-line-title">{line.title}</b>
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
              <legend className="cs-sr">Quantidade de {line.title}</legend>
              {line.single ? (
                <span className="store-line-single">1×</span>
              ) : (
                <>
                  <button
                    type="button"
                    className="store-step"
                    data-cursor=""
                    data-ctl="dec"
                    data-sfx=""
                    data-lcd-title={line.title}
                    data-lcd={line.quantity === 1 ? 'Tira do carrinho.' : 'Uma unidade a menos.'}
                    aria-label="Diminuir quantidade"
                    onClick={() =>
                      act(() => {
                        sfx.play('select');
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
                    data-lcd-title={line.title}
                    data-lcd={line.canIncrease ? 'Uma unidade a mais.' : 'Já está no máximo.'}
                    aria-label="Aumentar quantidade"
                    aria-disabled={line.canIncrease ? undefined : 'true'}
                    onClick={() => {
                      if (!line.canIncrease) {
                        sfx.play('error');
                        return;
                      }
                      act(() => {
                        sfx.play('select');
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
                data-lcd-title={line.title}
                data-lcd="Tira do carrinho."
                aria-label={`Remover ${line.title}`}
                onClick={() =>
                  act(() => {
                    sfx.play('back');
                    onRemove(line.sku);
                  })
                }
              >
                REMOVER
              </button>
            </fieldset>
          </li>
        ))}
      </ul>
      {/* o pé preso: a máscara da noite acima dele, nenhuma linha aparece fatiada por trás */}
      <div className="store-cart-foot">
        {changed ? <p className="store-cart-warn">{STORE_COPY.priceChanged}</p> : null}
        <p className="store-cart-total">
          <span className="store-cart-total-plate">TOTAL ATUAL</span>
          <b className="store-cart-total-value">{total}</b>
        </p>
        <div className="store-cart-actions" data-cursor-cols="2">
          <button
            type="button"
            className={`store-cart-action store-cart-copy is-${copy.state}`}
            data-cursor=""
            data-ctl="copy"
            data-sfx=""
            data-lcd-title="RESUMO"
            data-lcd="Copia o pedido para mandar ao atendimento."
            onClick={copySummary}
          >
            <PlateText text={copyLabel(copy.state)} />
          </button>
          <button
            type="button"
            className="store-cart-action store-cart-clear"
            data-cursor=""
            data-ctl="clear"
            data-lcd-title="ESVAZIAR"
            data-lcd="Tira tudo (pergunta antes)."
            onClick={() => act(() => setAsking((n) => n + 1))}
          >
            ESVAZIAR
          </button>
          {asking ? (
            <>
              {/* o véu da noite cobre a tela atrás da pergunta; a pergunta nasce logo acima das ações */}
              <span className="store-cart-veil" aria-hidden="true" />
              <ConfirmBox
                key={asking}
                // esvaziar não se desfaz: o cursor começa no NÃO
                defaultNo
                question="Esvaziar o carrinho?"
                onAnswer={(yes) => {
                  setAsking(0);
                  // o carrinho já vazio (outra aba esvaziou) não tem o que esvaziar
                  if (yes && cartRef.current.length > 0) onClear();
                }}
              />
            </>
          ) : null}
        </div>
      </div>
      <p className="store-cart-note">{STORE_COPY.checkoutNote}</p>
    </div>
  );
}
