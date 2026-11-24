import { describe, expect, it } from 'vitest';
import viteConfig from '../../../../vite.config.ts?raw';
import app from '../../../App.tsx?raw';
import page from '../../../features/store/ChampionStorePage.tsx?raw';
import main from '../../../main.tsx?raw';
import statusStrip from '../collection/StatusStrip.tsx?raw';
import detailCard from '../DetailCard.tsx?raw';
import storeCart from './StoreCart.tsx?raw';
import { STORE_COPY } from './storeView';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre os CSS do console e os tokens).
const cssFiles = import.meta.glob(['./store-screen.css', '../../../styles/tokens.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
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
    expect(page).toContain('Abrir carrinho com ${');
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
      'Diminuir quantidade',
      'Aumentar quantidade',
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
    expect(storeCart).toContain('useStickyHeads(rootRef, message)');
  });

  it('o recado da cópia sai sozinho (copiado e erro) e ESVAZIAR passa pela trava', () => {
    expect(storeCart).toContain('COPIED_MS');
    expect(storeCart).toContain('FAILED_MS');
    expect(storeCart).toContain('onClick={() => act(() => setAsking(');
    expect(storeCart).toContain('return () => onAsking?.(false);');
  });
});

describe('CHAMPION STORE: CSS (DA §3, §6, §9)', () => {
  it('o cartão de abertura tem a altura de um cartão: nada medido por script para fugir da dobra (lição da etapa 4)', () => {
    expect(page).not.toContain('storeFit');
    expect(page).not.toContain('--store-about-h');
    expect(page).not.toContain('ResizeObserver');
    expect(css).not.toContain('--store-about-h');
    expect(css).toMatch(/\.store-grid\s*\{[^}]*grid-auto-rows:\s*1fr/);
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
