import { describe, expect, it } from 'vitest';
import viteConfig from '../../../../vite.config.ts?raw';
import app from '../../../App.tsx?raw';
import page from '../../../features/store/ChampionStorePage.tsx?raw';
import main from '../../../main.tsx?raw';
import statusStrip from '../collection/StatusStrip.tsx?raw';
import detailCard from '../DetailCard.tsx?raw';
import screenState from '../ScreenState.tsx?raw';
import confirmBox from '../../ConfirmBox.tsx?raw';
import consoleDialog from '../../useConsoleDialog.ts?raw';
import storeCart from './StoreCart.tsx?raw';
import storeDetail from './StoreOfferDetail.tsx?raw';
import { STORE_COPY } from './storeView';
import useStoreCartSource from './useStoreCart.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre os CSS do console e os tokens).
const cssFiles = import.meta.glob(
  ['./store-screen.css', '../../../styles/tokens.css', '../../console.css'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;
const css = cssFiles['./store-screen.css'] ?? '';
const indexHtml =
  Object.values(
    import.meta.glob('../../../../index.html', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>,
  )[0] ?? '';
const tokens = cssFiles['../../../styles/tokens.css'] ?? '';
const consoleCss = cssFiles['../../console.css'] ?? '';

// Os arquivos da loja nova (fora os testes, que citam as palavras proibidas para procurá-las).
const storeFiles = import.meta.glob(['./*.{ts,tsx,css}', '!./*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Sem `eager`, o glob só lista os arquivos que existem.
const deletedFiles = import.meta.glob([
  '../../../features/store/ChampionStoreCartBridge.tsx',
  '../../../features/store/ChampionStoreCanonicalDisplaySync.tsx',
  '../../../features/store/champion-store-cart-layer.css',
  '../../../styles/player-portal-uat-polish.css',
  '../../../features/store/champion-store-cart.css',
  // o checkout de testes ganhou um bloco do store-screen.css com os tokens da loja (etapa 8, Task 2)
  '../../../features/store/premium-2xp-checkout.css',
]);

/** Os blocos `seletor { … }` do CSS (sem os @container/@media de fora: o corpo de cada regra). */
function cssBlocks(text: string): { selector: string; body: string }[] {
  const blocks: { selector: string; body: string }[] = [];
  const pattern = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(pattern)) {
    blocks.push({ selector: (match[1] ?? '').trim(), body: match[2] ?? '' });
  }
  return blocks;
}

describe('CHAMPION STORE: contrato da página', () => {
  it('lê o catálogo e o carrinho direto, sem a cola por DOM', () => {
    for (const name of [
      'useStoreCart',
      'addButtonState',
      'storeCards',
      'cartAnnouncement',
      'createActionLatch',
      'screenTransition',
      'rememberScreenItem',
    ]) {
      expect(page, name).toContain(name);
    }
    expect(page.match(/role="status"/g) ?? []).toHaveLength(1);
    for (const name of [
      'HubModuleHeader',
      'MutationObserver',
      'querySelectorAll',
      'createPortal',
    ]) {
      expect(page, name).not.toContain(name);
    }
    expect(page).toContain('export function ChampionStorePage()');
  });

  it('a loja não chama rede nem monta o checkout de staging (dinheiro, regra dura)', () => {
    const files = { 'ChampionStorePage.tsx': page, ...storeFiles };
    expect(Object.keys(storeFiles).length).toBeGreaterThanOrEqual(6);
    for (const [file, text] of Object.entries(files)) {
      for (const word of [
        'fetch(',
        '/api/',
        'createPending2XpOrder',
        'checkoutIntentId',
        'Premium2XpCartCheckout',
        'bulbagarden',
      ]) {
        expect(text, `${file}: ${word}`).not.toContain(word);
      }
    }
  });

  it('a cola por DOM e o CSS do UAT saíram (spec 5.8)', () => {
    expect(main).not.toContain('ChampionStoreCartBridge');
    expect(main).not.toContain('ChampionStoreCanonicalDisplaySync');
    expect(main).not.toContain('champion-store-cart-layer.css');
    expect(app).not.toContain('CHAMPION_STORE_OFFERS');
    expect(app).not.toContain('hideMissingStoreArt');
    expect(app).toContain(
      "import { ChampionStorePage } from './features/store/ChampionStorePage';",
    );
    expect(indexHtml).not.toContain('player-portal-uat-polish');
    expect(viteConfig).not.toContain('player-portal-uat-polish');
    expect(Object.keys(deletedFiles)).toEqual([]);
  });

  it('peças do console: faixa da loja, sub-telas, ficha e dicas', () => {
    expect(statusStrip).toMatch(/export type StripKind = [^;]*'store'/);
    expect(page).toContain('kind="store"');
    expect(page).toContain('<StripCount label="GAMEPASSES"');
    expect(page).toContain('<StripCount label="CARRINHO"');
    expect(page).toContain('store-cart-link strip-link');
    expect(page).toContain('Ver carrinho, ${');
    expect(page).toContain("green: 'STORE'");
    expect(page).toContain("screenTransition.request({ kind: 'grow'");
    expect(page).toContain("screenTransition.request({ kind: 'shrink' }");
    expect(page).toContain('shrinkTo(');
    expect(page).toContain('data-console-back');
    expect(page).toContain('STORE_COPY.checkoutNote');
    expect(page).toContain('useWideScreen()');
    // nenhum código de máquina na tela (Decisão 6): o código só num atributo de dados
    expect(page).toContain('data-store-code');
    expect(page).not.toContain('API');
  });

  it('o cartão de detalhe ganha o tom da loja e um miolo só quando pedidos', () => {
    expect(detailCard).toContain("tone?: 'store'");
    expect(detailCard).toContain('children?: ReactNode');
    expect(detailCard).toMatch(/tone === 'store' \? 'dt is-store' : 'dt'/);
    expect(detailCard.match(/is-store/g) ?? []).toHaveLength(1);
  });
});

describe('CHAMPION STORE: o CARRINHO (Task 3)', () => {
  it('quantidades, resumo e esvaziar com confirmação, sem rede', () => {
    for (const word of [
      'ConfirmBox',
      'defaultNo',
      'Esvaziar o carrinho?',
      'navigator.clipboard',
      'cartSummary',
      'createActionLatch',
      'stepNames(',
      'REMOVER',
      'TOTAL ATUAL',
      'STORE_COPY.priceChanged',
      'championStoreCartHasPriceChanges',
      'nextCursorSku',
      'copyLabel',
      'data-cursor-cols="reading"',
      'STORE_COPY.checkoutNote',
    ]) {
      expect(storeCart, word).toContain(word);
    }
    for (const word of [
      'window.confirm',
      'setTimeout(() => setConfirmClear',
      'fetch(',
      'Premium2XpCartCheckout',
      'role="status"',
    ]) {
      expect(storeCart, word).not.toContain(word);
    }
  });

  it('a página monta o carrinho de verdade (uma só região de status, na página)', () => {
    expect(page).toContain('<StoreCart');
    expect(page).toContain('STORE_COPY.emptyTitle');
    expect(page).toContain('STORE_COPY.emptyLine');
    expect(page).toContain('VER GAMEPASSES');
    expect(page.match(/role="status"/g) ?? []).toHaveLength(1);
  });

  it('o aviso global é o texto de hoje', () => {
    expect(STORE_COPY.priceChanged).toBe(
      'O catálogo mudou desde que um item foi adicionado. O total abaixo já usa o preço atual.',
    );
  });

  it('ruling do controlador: no celular o resumo vem depois das linhas, em fluxo (nada preso embaixo fatia linha)', () => {
    // o pé base não é preso; só o cartão de resumo do computador (contêiner ≥ 720) fica preso no alto da coluna
    expect(css).toMatch(/^\.store-cart-foot\s*\{[^}]*position:\s*relative/m);
    expect(css).not.toMatch(/^\.store-cart-foot\s*\{[^}]*position:\s*sticky/m);
    expect(css).toMatch(
      /@container store \(min-width: 720px\)[\s\S]*?\.store-cart-foot\s*\{[^}]*position:\s*sticky;\s*top:\s*0/,
    );
    // sem números de desenho para um pé preso embaixo, sem a faixa do recado deslocada 8px
    expect(css).not.toContain('scroll-padding-bottom');
    expect(css).not.toMatch(/\.cs-strip\.has-message\s*\{[^}]*top:\s*8px/);
    // gate r1 (S7): a faixa nunca troca ITENS/TOTAL por um recado nem fica presa
    expect(storeCart).not.toContain('useStickyHeads');
    expect(storeCart).toContain('message=""');
  });

  it('o recado da cópia sai sozinho (copiado e erro) e ESVAZIAR passa pela trava', () => {
    expect(storeCart).toContain('COPIED_MS');
    expect(storeCart).toContain('FAILED_MS');
    // o clique guarda o ESVAZIAR (C12, etapa 8) e passa pela trava
    expect(storeCart).toContain('act(() => setAsking((n) => n + 1));');
    expect(storeCart).toContain('return () => onAsking?.(false);');
  });
});

describe('CHAMPION STORE: CSS (DA §3, §6, §9)', () => {
  it('o cartão de abertura tem a altura de um cartão: nada medido por script para fugir da dobra (lição da etapa 4)', () => {
    expect(page).not.toContain('storeFit');
    expect(page).not.toContain('--store-about-h');
    expect(page).not.toContain('ResizeObserver');
    expect(css).not.toContain('--store-about-h');
    expect(css).toMatch(/\.store-grid\s*\{[^}]*grid-auto-rows:\s*auto/);
    expect(css).not.toMatch(/\[data-short\][^{]*\.store-about-lead\s*\{/);
  });

  it('tokens novos só os dois da loja', () => {
    expect(tokens).toMatch(/--store-night:\s*#12021f;/);
    expect(tokens).toMatch(/--store-deep:\s*#51107a;/);
  });

  it('cores só por tokens; sem desfoque, sem degradê, sem sombra suave', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toContain('blur(');
    expect(css).not.toContain('gradient');
    for (const { selector, body } of cssBlocks(css)) {
      for (const shadow of body.matchAll(/box-shadow:\s*([^;]+);/g)) {
        for (const layer of (shadow[1] ?? '').split(/,(?![^(]*\))/)) {
          if (layer.trim() === 'none') continue;
          const lengths = layer.trim().match(/-?\d+(?:\.\d+)?(?:px)?(?=\s|$)/g) ?? [];
          expect(lengths[2] ?? '0', `${selector}: ${layer}`).toMatch(/^0(px)?$/);
        }
      }
    }
  });

  it('DotGothic nunca abaixo de 15px', () => {
    for (const { selector, body } of cssBlocks(css)) {
      if (!body.includes('var(--font-game)')) continue;
      for (const size of body.matchAll(/(?:font-size:\s*|font:\s*)(\d+)px/g)) {
        expect(Number(size[1]), selector).toBeGreaterThanOrEqual(15);
      }
    }
  });

  it('nome do cartão quebra em qualquer lugar; pixel só nos sprites; o cursor para no cartão inteiro', () => {
    expect(css).toMatch(/\.pass-name\s*\{[^}]*overflow-wrap:\s*anywhere/);
    for (const { selector, body } of cssBlocks(css)) {
      if (body.includes('image-rendering: pixelated')) expect(selector).toContain('.is-pixel');
    }
    expect(css).toMatch(/image-rendering:\s*pixelated/);
    expect(css).toMatch(/\.pass\s*\{[^}]*scroll-margin/);
  });
});

/** O corpo da primeira regra cujo seletor é exatamente `selector` (fora de @container/@media ou dentro deles). */
function ruleBody(selector: string): string {
  return cssBlocks(css).find((block) => block.selector === selector)?.body ?? '';
}

describe('CHAMPION STORE: portão r1 — composição e arte (S1–S12)', () => {
  it('S1: o palco da ficha tem a altura da arte (preso só no alto); a arte tem tamanho real e carrega já', () => {
    expect(ruleBody('.dt.is-store > .dt-art')).toMatch(/align-self:\s*start/);
    expect(ruleBody('.dt.is-store > .dt-art')).toMatch(/min-height:\s*0/);
    const pcStage = ruleBody('#console-screen:not([data-short]) .cs-detail .dt.is-store > .dt-art');
    expect(pcStage).toMatch(/align-self:\s*start/);
    expect(pcStage).toMatch(/place-items:\s*start center/);
    // o palco inteiro preso no alto enquanto o texto rola; a arte nunca presa dentro dele (o r1 a grudava no pé)
    expect(pcStage).toMatch(/position:\s*sticky;\s*top:\s*10px/);
    for (const { selector, body } of cssBlocks(css)) {
      if (/store-detail-art|store-ball/.test(selector))
        expect(body, selector).not.toContain('sticky');
      if (/dt-art/.test(selector)) expect(body, selector).not.toMatch(/bottom:\s*\d/);
    }
    expect(storeDetail).not.toContain('loading="lazy"');
    expect(storeDetail.match(/fetchPriority="high"/g) ?? []).toHaveLength(2);
    expect(storeDetail.match(/width=\{art\.width\}/g) ?? []).toHaveLength(3);
  });

  it('S2: uma bola só, de tampa vermelha, no ladrilho da noite (também no carrinho vazio)', () => {
    expect(ruleBody('.store-ball-top')).toMatch(/fill:\s*var\(--red\)/);
    expect(ruleBody('.store-ball-tile')).toMatch(/background:\s*var\(--store-night\)/);
    expect(storeDetail).toContain('className="store-ball-floor"');
    expect(page).toContain('art={<StoreBallTile size="state" />}');
    expect(screenState).toContain('art?: ReactNode');
  });

  it('S3: a Terastalização com recorte próprio', () => {
    const crop = ruleBody('.dt.is-store .store-detail-art.is-crop-top');
    expect(crop).toMatch(/aspect-ratio:\s*16 \/ 9/);
    expect(crop).toMatch(/object-fit:\s*cover/);
  });

  it('S4: o cartão de abertura fora da lista; nome em até 2 linhas', () => {
    expect(page.indexOf('className="store-about-cell"')).toBeLessThan(
      page.indexOf('className="store-grid"'),
    );
    expect(page).not.toMatch(/<li className="store-about-cell"/);
    expect(ruleBody('.pass-name')).toMatch(/-webkit-line-clamp:\s*2/);
  });

  it('S5: a peça de crescer/encolher e o véu ficam escuros dentro da loja', () => {
    const morph = ruleBody('.cs-glass:has(.store-screen) .cs-morph');
    expect(morph).toMatch(/background:\s*var\(--store-deep\)/);
    expect(morph).toMatch(/border-color:\s*var\(--neon\)/);
    expect(ruleBody('.cs-glass:has(.store-screen) .cs-morph-veil')).toMatch(
      /background:\s*var\(--store-night\)/,
    );
  });

  it('S6: o véu do ESVAZIAR é pontilhado, do tamanho da loja (não estica a rolagem)', () => {
    expect(ruleBody('.store-screen')).toMatch(/position:\s*relative/);
    expect(ruleBody('.store-cart-veil')).toMatch(/inset:\s*0/);
    expect(css).not.toContain('-200vh');
    expect(ruleBody('.store-cart-veil pattern rect')).toMatch(/fill:\s*var\(--store-night\)/);
    expect(storeCart).toMatch(/<pattern id=\{ditherId\} width="4" height="4"/);
  });

  it('S7/S10: o retorno da cópia fica no botão e no LCD; rótulos curtos', () => {
    expect(storeCart).toContain('data-lcd={copyInfo.text}');
    expect(css).not.toContain('has-message');
    expect(storeDetail).toContain('addButtonText(addState)');
  });

  it('S8: as minis do LCD seguem uma regra só e nunca quebram', () => {
    expect(page).toContain('minis: storeMinis(cart)');
    expect(ruleBody('.cs-dex:has(.store-screen) .cs-minis i')).toMatch(/white-space:\s*nowrap/);
  });

  it('S11/S12: a placa do vazio é só texto; preço da ficha 12px; − com cursor não parece apagado', () => {
    const plate = ruleBody('.store-cart .cs-plate');
    expect(plate).toMatch(/border:\s*0/);
    expect(plate).toMatch(/box-shadow:\s*none/);
    expect(ruleBody('#console-screen .cs-detail .dt.is-store .dt-fact:first-child dd')).toMatch(
      /font:\s*12px/,
    );
    const stepFocus = cssBlocks(css).find((block) =>
      block.selector.startsWith('#console-screen .store-step[data-cursor]:focus-visible'),
    );
    expect(stepFocus?.body).toMatch(/background:\s*var\(--white\)/);
  });
});

describe('CHAMPION STORE: portão r1 — interação e acessibilidade (S13–S21)', () => {
  it('S13: o carrinho abre num item de leitura (o título da 1ª linha), nunca num controle que remove', () => {
    expect(storeCart).toMatch(
      /className="store-line-title store-read"\s+tabIndex=\{-1\}\s+data-cursor=""/,
    );
  });

  it('S14: as dicas dizem o verbo do A do item sob o cursor', () => {
    expect(page).toContain('storeHints(hintA)');
    expect(page).not.toContain("['A', 'escolher']");
    for (const verb of ['−1', '+1', 'remover', 'copiar', 'esvaziar']) {
      expect(storeCart).toContain(
        `data-hint-a${verb === '+1' ? "={line.canIncrease ? '+1'" : `="${verb}"`}`,
      );
    }
    expect(storeDetail).toContain("'adicionar'");
    expect(storeDetail).toContain('data-hint-a="ver carrinho"');
    expect(page).toContain("hint: 'abrir'");
  });

  it('S22 (code-r1 #8): o carrinho salvo estragado é regravado saneado ao abrir, como a ponte de hoje', () => {
    expect(useStoreCartSource).toContain(
      'if (raw && raw !== JSON.stringify(cartRef.current)) writeStoredCart(storage, cartRef.current);',
    );
  });

  it('S15: outra aba muda o carrinho: recado curto, sem prender a faixa', () => {
    expect(useStoreCartSource).toContain('setExternal((n) => n + 1)');
    expect(page).toContain('TAB_NOTICE_MS = 2200');
  });

  it('S16: a plaquinha de ADICIONAR pisca 2 degraus e fica parada no movimento reduzido', () => {
    expect(ruleBody('.store-add-count.is-bump')).toMatch(/steps\(2, jump-none\)/);
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.store-add-count\.is-bump\s*\{\s*animation:\s*none/,
    );
  });

  it('S18–S21: nomes com o texto visível, uma região viva só, variantes como radiogroup', () => {
    expect(page).toContain('aria-label={`Ver carrinho, ${');
    expect(detailCard).toContain('announce = true');
    expect(storeDetail).toContain('announce={false}');
    expect(storeDetail).toContain('role="radiogroup"');
    expect(storeDetail).toContain('aria-checked={entry.code === variant}');
    expect(storeDetail).not.toContain('aria-pressed');
    expect(storeCart).toContain('<span className="cs-sr">quantidade 1</span>');
  });
});

describe('CHAMPION STORE: portão r2', () => {
  it('T1: ESVAZIAR — uma caixa só (pergunta no alto, SIM/NÃO lado a lado), o resto sob o véu e inerte', () => {
    // a pergunta é filha do resumo (não das ações): ela cobre o pé inteiro, nunca fica entre pedaços dele
    const actions = storeCart.indexOf('className="store-cart-actions"');
    const confirm = storeCart.indexOf('<ConfirmBox');
    const note = storeCart.indexOf('className="store-cart-note"');
    expect(actions).toBeGreaterThan(0);
    expect(confirm).toBeGreaterThan(actions);
    expect(confirm).toBeLessThan(note);
    expect(storeCart.slice(actions, confirm)).toMatch(/ESVAZIAR\s*<\/button>\s*<\/div>/);
    // tudo do carrinho fora da caixa fica inerte (linhas, aviso, TOTAL, ações e a nota)
    expect(storeCart.match(/inert=\{locked\}/g) ?? []).toHaveLength(5);
    // a caixa: o cartão da loja, por cima do véu, em todos os tamanhos
    const box = ruleBody('.store-cart-foot > .cs-confirm');
    expect(box).toMatch(/position:\s*absolute/);
    expect(box).toMatch(/background:\s*var\(--store-deep\)/);
    expect(box).toMatch(/border:\s*3px solid var\(--neon\)/);
    expect(box).toMatch(/z-index:\s*7/);
    expect(ruleBody('.store-cart-foot > .cs-confirm > .cs-confirm-choices')).toMatch(
      /flex-direction:\s*row/,
    );
    // nada mais acima do véu: as ações perderam o z-index 6; a pergunta não se ancora mais nas ações
    expect(ruleBody('.store-cart-actions > .store-cart-action')).not.toMatch(/z-index/);
    expect(ruleBody('.store-cart-body.is-asking > .store-cart-foot > :not(.cs-confirm)')).toMatch(
      /visibility:\s*hidden/,
    );
    expect(css).not.toContain('.store-cart-actions > .cs-confirm');
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.store-cart-foot > \.cs-confirm\s*\{\s*animation:\s*none/,
    );
  });

  it('T2: recado de outra aba com a pergunta aberta: as dicas da pergunta ficam; o recado vai só para a fala', () => {
    expect(page).toMatch(
      /hints:\s*view\.kind === 'cart' && cartAsking && !cartEmpty \? \(\s*CONFIRM_HINTS\s*\) : tabNotice/,
    );
  });

  it('T3: a Poké Ball de pixel sempre em escala inteira e no máximo 8px por pixel; sem arte, uma moldura só', () => {
    const sizes = cssBlocks(css)
      .filter(
        ({ selector }) => /\.store-ball\s*$/.test(selector) || /> \.store-ball$/.test(selector),
      )
      .map(({ selector, body }) => ({
        selector,
        width: Number(body.match(/width:\s*(\d+)px/)?.[1] ?? Number.NaN),
        height: Number(body.match(/height:\s*(\d+)px/)?.[1] ?? Number.NaN),
      }));
    expect(sizes.length).toBeGreaterThan(5);
    for (const { selector, width, height } of sizes) {
      expect(width % 12, selector).toBe(0);
      expect(width, selector).toBeLessThanOrEqual(96);
      expect(height, selector).toBe((width / 12) * 13);
    }
    // grade do pc 4px; ficha no celular 8px; deitado 6px; carrinho vazio na tela baixa 4px
    expect(ruleBody('#console-screen:not([data-short]) .pass-art > .store-ball')).toMatch(
      /width:\s*48px/,
    );
    expect(ruleBody('.store-ball-tile.is-detail > .store-ball')).toMatch(/width:\s*96px/);
    const shortDetail = cssBlocks(css).filter(
      ({ selector }) =>
        selector ===
        '#console-screen[data-short] .dt.is-store .store-ball-tile.is-detail > .store-ball',
    );
    // o quadrinho de 64 (tela baixa estreita) 4px; a ficha deitada 6px
    expect(shortDetail.map(({ body }) => body.match(/width:\s*(\d+)px/)?.[1])).toEqual([
      '48',
      '72',
    ]);
    expect(ruleBody('#console-screen[data-short] .store-ball-tile.is-state > .store-ball')).toMatch(
      /width:\s*48px/,
    );
    // sem arte: o palco é a noite (sem ladrilho dentro), na altura de uma foto 16:9 do mesmo tamanho de tela
    expect(ruleBody('.dt.is-store > .dt-art:has(> .store-stage > .store-ball-tile)')).toMatch(
      /background:\s*var\(--store-night\)/,
    );
    const tile = ruleBody('.dt.is-store .store-ball-tile.is-detail');
    expect(tile).toMatch(/aspect-ratio:\s*16 \/ 9/);
    expect(tile).toMatch(/border:\s*0/);
    expect(tile).toMatch(/box-shadow:\s*none/);
  });

  it('T5: no pc o palco centra na altura da primeira tela do texto (sem noite vazia embaixo), preso ao rolar', () => {
    const pcStage =
      cssBlocks(css).find(
        ({ selector, body }) =>
          selector === '#console-screen:not([data-short]) .cs-detail .dt.is-store > .dt-art' &&
          body.includes('max-height'),
      )?.body ?? '';
    expect(css).toMatch(
      /@media \(min-width: 900px\) and \(min-height: 520px\) \{\s*@container store \(min-width: 720px\)/,
    );
    expect(pcStage).toMatch(/align-self:\s*stretch/);
    expect(pcStage).toMatch(/min-height:\s*min-content/);
    expect(pcStage).toMatch(/max-height:\s*calc\(/);
    expect(pcStage).toMatch(/place-items:\s*center/);
    expect(pcStage).toMatch(/position:\s*sticky;\s*top:\s*10px/);
    expect(pcStage).toMatch(/background:\s*none/);
    expect(ruleBody('#console-screen:not([data-short]) .dt.is-store .store-stage')).toMatch(
      /background:\s*var\(--store-deep\)/,
    );
    expect(storeDetail).toContain('<span className="store-stage">');
    expect(page).not.toContain('ResizeObserver');
  });

  it('T6/T7: arte da ficha sem alt repetido; miniaturas tardias com loading lazy', () => {
    expect(storeDetail).not.toContain('alt={art.alt}');
    // o sprite e a ilustração da ficha (a bola de pixel é aria-hidden)
    expect(storeDetail.match(/alt=""/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(page).toContain('loading={thumbLoading(index, desk)}');
  });

  it('T9: a cópia não mexe no estado depois de o carrinho sair da tela', () => {
    expect(storeCart).toContain('mountedRef.current');
    expect(storeCart).toMatch(/if \(!mountedRef\.current\) return;/);
  });
});
describe('CHAMPION STORE: etapa 8, Task 5 (menores C3–C20)', () => {
  it('C3: a lista INCLUI anda item por item (nenhum item do cursor mais alto que a tela baixa)', () => {
    const list = storeDetail.slice(storeDetail.indexOf('<ul'), storeDetail.indexOf('</ul>'));
    expect(list).toContain('className="store-includes"');
    expect(list).toContain('data-cursor-cols="1"');
    const ul = list.slice(0, list.indexOf('>'));
    expect(ul).not.toContain('data-cursor=""');
    const li = list.slice(list.indexOf('<li'));
    expect(li).toContain('data-cursor=""');
    expect(li).toContain('className="store-read"');
  });

  it('C8: o carrinho vazio na tela baixa dá 10px de respiro entre o VER GAMEPASSES e a etiqueta ROTOM', () => {
    // a etiqueta passa 8px acima da caixa do Rotom: o vão da tela de estado é 8 + 10
    expect(ruleBody('#console-screen[data-short] .store-cart > .cs-screen-state')).toMatch(
      /gap:\s*18px/,
    );
    // o ladrilho da bola encolhe o mesmo tanto na tela baixa: o Rotom não desce
    expect(ruleBody('#console-screen[data-short] .store-cart .store-ball-tile.is-state')).toMatch(
      /padding:\s*8px 16px 6px/,
    );
  });

  it('C9: no pc, a ficha sem arte põe a bola num chão de pontos 2 × 2 neon (só no pc)', () => {
    const tile = storeDetail.slice(
      storeDetail.indexOf('export function StoreBallTile'),
      storeDetail.indexOf('function OfferArt'),
    );
    expect(tile).toContain('className="store-stage-floor"');
    expect(tile).toContain("size === 'detail'");
    expect(ruleBody('.store-stage-floor')).toMatch(/display:\s*none/);
    expect(ruleBody('.store-stage-floor pattern rect')).toMatch(/fill:\s*var\(--neon\)/);
    expect(
      ruleBody('#console-screen:not([data-short]) .dt.is-store .store-ball-tile.is-detail > .store-stage-floor'),
    ).toMatch(/display:\s*block/);
  });

  it('C10: com ESVAZIAR aberto no celular a caixa ocupa o resumo inteiro (nenhum vão escuro acima dela)', () => {
    const box = ruleBody('.store-cart-foot > .cs-confirm');
    // no mínimo a altura do resumo (cobre o aviso e o TOTAL escondidos); mais alta que ele, cresce para cima
    expect(box).toMatch(/min-height:\s*100%/);
    expect(box).toMatch(/bottom:\s*0/);
    expect(box).not.toMatch(/(^|[^-])top:/);
  });

  it('C11: o ladrilho do carrinho vazio tem a borda neon de 3px do palco', () => {
    expect(ruleBody('.store-cart .store-ball-tile.is-state')).toMatch(/border-color:\s*var\(--neon\)/);
  });

  it('C12: o NÃO do ESVAZIAR devolve o cursor ao ESVAZIAR guardado no clique (não ao foco do mesmo desenho)', () => {
    expect(storeCart).toMatch(/clearRef\.current = event\.currentTarget/);
    expect(storeCart).toMatch(/returnTo=\{\(\) => clearRef\.current\}/);
    expect(confirmBox).toMatch(/returnTo\?\(\): HTMLElement \| null/);
    expect(confirmBox).toMatch(/useConsoleDialog\([\s\S]*?returnTo/);
    expect(consoleDialog).toMatch(/returnRef\.current\?\.\(\) \?\?/);
  });

  it('C13: o comentário do inert diz o que acontece (efeito do pai depois do da caixa), sem "um desenho depois"', () => {
    expect(storeCart).not.toContain('um desenho');
  });

  it('C14: SIM e NÃO andam pela geometria desenhada (lado a lado ou empilhados), nunca uma coluna fixa', () => {
    expect(confirmBox).not.toContain('data-cursor-cols="1"');
    expect(confirmBox).toContain('data-cursor-cols="geometry"');
  });

  it('C15: fechar a pergunta ESVAZIAR apaga o recado de outra aba (ele não sobra nas dicas)', () => {
    expect(page).toMatch(/const onCartAsking = useCallback\(\(open: boolean\) => \{/);
    expect(page).toContain('onAsking={onCartAsking}');
  });

  it('fix 1 (C15): o recado só sai quando a pergunta fecha de verdade (aberta → fechada), não ao abrir nem ao entrar', () => {
    // o carrinho chama onAsking(false) na limpeza a cada troca e ao montar: só o fechar de uma pergunta aberta conta
    expect(page).toMatch(/if \(!open && cartAskingRef\.current\) setTabNotice\(false\);/);
    expect(page).toMatch(/cartAskingRef\.current = open;/);
    expect(page).not.toMatch(/if \(!open\) setTabNotice\(false\);/);
  });

  it('C16: a fórmula do palco do pc segue a geometria da casca (senão: recalcular o palco do pc)', () => {
    const message = 'recalcular o palco do pc (store-screen.css: 37.3 * var(--u) - 137px)';
    expect(css, message).toContain('max-height: calc(37.3 * var(--u) - 137px)');
    const pc = consoleCss.slice(consoleCss.indexOf('@media (min-width: 900px) and (min-height: 520px)'));
    expect(pc, message).toContain(
      '--W: min(1320px, calc(100vw - 48px), calc((100dvh - 28px) * 1.5));',
    );
    expect(pc, message).toContain('--u: calc(var(--W) / 100);');
    expect(pc, message).toContain('aspect-ratio: 1.5;');
    expect(pc, message).toContain('height: 71%;');
    expect(pc, message).toContain('padding: 2% 2.4% 1.8%;');
    expect(pc, message).toContain('--bezel-pb: calc(3.6 * var(--u));');
    expect(pc, message).toContain(
      'padding: calc(1.8 * var(--u)) calc(3 * var(--u)) var(--bezel-pb);',
    );
  });

  it('C17: num controle apagado (NO CARRINHO, + no máximo) as dicas não dizem "✚ ler"', () => {
    expect(storeCart).toContain("data-hint-a={line.canIncrease ? '+1' : ''}");
    expect(storeDetail).toContain("data-hint-a={addState.disabled ? '' : 'adicionar'}");
  });

  it('C19: o inert do carrinho liga no efeito do pai, depois de a caixa guardar quem a abriu', () => {
    expect(storeCart).toContain('const locked = asking > 0 && lockedOn;');
    expect(storeCart).toMatch(/useEffect\(\(\) => \{\s*setLockedOn\(asking > 0\);\s*\}, \[asking\]\);/);
    expect(storeCart).not.toMatch(/useLayoutEffect\(\(\) => \{\s*setLockedOn/);
  });
});
