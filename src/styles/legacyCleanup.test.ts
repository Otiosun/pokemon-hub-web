import { describe, expect, it } from 'vitest';

/** Os 53 CSS do layout antigo: `git ls-tree -r --name-only eb11355 | grep '\.css$'` (spec 5.6). */
const LEGACY_CSS = [
  '/src/components/hub-module-header.css',
  '/src/components/hub-navigation-pokedex-compact.css',
  '/src/components/hub-navigation.css',
  '/src/features/admin/admin-audit.css',
  '/src/features/admin/admin-batch-rewards.css',
  '/src/features/admin/admin-content.css',
  '/src/features/admin/admin-guide.css',
  '/src/features/admin/admin-page.css',
  '/src/features/admin/admin-player360.css',
  '/src/features/admin/admin-premium-delivery.css',
  '/src/features/admin/admin-premium-staging.css',
  '/src/features/admin/admin-premium-support.css',
  '/src/features/admin/admin-team.css',
  '/src/features/admin/premium-staging-session-gate.css',
  '/src/features/asset-lab/generations-viewer.css',
  '/src/features/benefits/benefits-page.css',
  '/src/features/collection/owned-pokemon-collection-dex-scale.css',
  '/src/features/collection/owned-pokemon-collection-v2.css',
  '/src/features/collection/owned-pokemon-collection.css',
  '/src/features/collection/owned-pokemon-context-filter.css',
  '/src/features/collection/owned-pokemon-detail-menu.css',
  '/src/features/collection/owned-pokemon-detail-review-polish.css',
  '/src/features/collection/owned-pokemon-detail.css',
  '/src/features/collection/owned-pokemon-filters.css',
  '/src/features/inventory/inventory-page.css',
  '/src/features/journey/journey-benefits-entry.css',
  '/src/features/journey/journey-page-review-fixes.css',
  '/src/features/journey/journey-page.css',
  '/src/features/journey/journey-trainer-card-v2-reference-fixes.css',
  '/src/features/journey/journey-trainer-card-v2.css',
  '/src/features/journey/journey-trainer-card-zhoulia.css',
  '/src/features/journey/journey-uat-polish.css',
  '/src/features/music/beyond-music-player.css',
  '/src/features/pokedex/pokedex-index-discovery.css',
  '/src/features/pokedex/pokedex-index.css',
  '/src/features/pokedex/pokedex-progress-readout.css',
  '/src/features/pokedex/pokedex-species-polish.css',
  '/src/features/pokedex/pokedex-species-research.css',
  '/src/features/pokedex/pokedex-species-review-polish.css',
  '/src/features/pokedex/pokedex-species.css',
  '/src/features/pokedex/pokemon-asset-integration.css',
  '/src/features/store/champion-store-cart-layer.css',
  '/src/features/store/champion-store-cart.css',
  '/src/features/store/premium-2xp-checkout.css',
  '/src/features/systems/systems.css',
  '/src/features/team/team-page.css',
  '/src/form-control-reset.css',
  '/src/hub-route-fallback-v3.css',
  '/src/pokedex-qa-fixes.css',
  '/src/styles.css',
  '/src/styles/player-portal-uat-polish.css',
  '/src/visual-assets/pokemon-asset-image.css',
  '/src/visual-assets/type-assets.css',
] as const;

/** Os antigos que ainda carregavam regra viva: a Task 2 os mudou para o console e a lista ficou vazia. */
const TASK2_PENDING: readonly string[] = [];

// sem `eager`, o glob só lista o que existe
const existingCss = Object.keys(import.meta.glob('/src/**/*.css'));

const main =
  (
    import.meta.glob('/src/main.tsx', { query: '?raw', import: 'default', eager: true }) as Record<
      string,
      string
    >
  )['/src/main.tsx'] ?? '';
const base =
  (
    import.meta.glob('/src/styles/base.css', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
  )['/src/styles/base.css'] ?? '';
const texts = {
  ...(import.meta.glob(['/src/**/*.{ts,tsx,html}', '!/src/**/*.test.{ts,tsx}'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob(['/scripts/**/*.{tsx,mjs,html}', '!/scripts/qa/**'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  // os comentários dos CSS também não citam um apagado (etapa 8, Task 2, fix 1)
  ...(import.meta.glob('/src/**/*.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob(['/index.html', '/vite.config.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
};

/** Nomes dos apagados (e do que já saiu antes): ninguém fora dos testes pode citá-los. */
const DELETED_NAMES = [
  "styles.css'",
  'form-control-reset',
  'pokedex-qa-fixes',
  'hub-module-header',
  'HubModuleHeader',
  'AdminPremiumOrderActions',
  'player-portal-uat-polish',
  'beyond-music-player',
  'launcher',
  // Task 2: os últimos CSS antigos viraram arquivos do console
  'journey-trainer-card-',
  'owned-pokemon-detail-menu',
  'generations-viewer.css',
  'pokemon-asset-image.css',
  'type-assets.css',
  'premium-2xp-checkout',
];

const BASE_IMPORTS = ['./styles/fonts.css', './styles/tokens.css', './styles/base.css'];

describe('limpeza do layout antigo (etapa 8, spec 5.6)', () => {
  it('a lista de eb11355 tem os 53 CSS e a pendência da Task 2 sai dela', () => {
    expect(new Set(LEGACY_CSS).size).toBe(53);
    for (const file of TASK2_PENDING) expect(LEGACY_CSS).toContain(file);
  });

  it('dos 53 CSS antigos só sobrevivem os que a Task 2 ainda vai mudar de lugar', () => {
    const survivors = existingCss.filter((file) =>
      (LEGACY_CSS as readonly string[]).includes(file),
    );
    for (const file of survivors) {
      if (!TASK2_PENDING.includes(file))
        throw new Error(`${file} é do layout antigo e ainda existe`);
    }
  });

  it('o main.tsx carrega primeiro a base nova: fonts, tokens e base, nessa ordem', () => {
    const cssImports = [...main.matchAll(/^import '([^']+\.css)';$/gm)].map(
      (match) => match[1] ?? '',
    );
    expect(cssImports.slice(0, 3)).toEqual(BASE_IMPORTS);
    const pending = (path: string) => TASK2_PENDING.includes(`/src/${path.replace(/^\.\//, '')}`);
    expect(cssImports.filter((path) => !pending(path))).toEqual(BASE_IMPORTS);
  });

  it('nenhum texto de src, scripts, index.html ou vite.config cita um apagado', () => {
    expect(Object.keys(texts)).toContain('/index.html');
    expect(Object.keys(texts)).toContain('/vite.config.ts');
    expect(Object.keys(texts)).toContain('/scripts/check-menu-layout.mjs');
    expect(Object.keys(texts)).toContain('/src/console/screens/journey/trainer-card-art.css');
    expect(texts['/src/console/screens/journey/trainer-card-art.css']?.length ?? 0).toBeGreaterThan(
      0,
    );
    for (const [file, text] of Object.entries(texts)) {
      for (const name of DELETED_NAMES) {
        if (text.includes(name)) throw new Error(`${file} ainda cita ${name}`);
      }
    }
  });

  it('a base nova só usa tokens: sem hex, degradê, Inter, system-ui nem as classes da página velha', () => {
    expect(base.length).toBeGreaterThan(0);
    expect(base).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(base).not.toContain('gradient');
    expect(base).not.toContain('Inter');
    expect(base).not.toContain('system-ui');
    expect(base).not.toContain('.shell');
    expect(base).not.toContain('.hero');
    expect(base).toContain('var(--ink)');
    expect(base).toContain('var(--cream)');
    expect(base).toContain('var(--font-work)');
    expect(base).toContain('@media (prefers-reduced-motion: reduce)');
    expect(base).toMatch(/fieldset\s*\{[^}]*min-width:\s*0;[^}]*border:\s*0;/s);
  });
});

// ---------- Task 2: os CSS que ainda tinham regra viva moram no console, com o mesmo seletor ----------
const movedCss = import.meta.glob(
  [
    '/src/console/screens/journey/trainer-card-art.css',
    '/src/console/screens/pokedex/viewer-3d.css',
    '/src/console/visual-assets.css',
    '/src/console/screens/collection/owned-detail.css',
    '/src/console/screens/store/store-screen.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const artCss = movedCss['/src/console/screens/journey/trainer-card-art.css'] ?? '';
const viewerCss = movedCss['/src/console/screens/pokedex/viewer-3d.css'] ?? '';
const assetsCss = movedCss['/src/console/visual-assets.css'] ?? '';
const ownedCss = movedCss['/src/console/screens/collection/owned-detail.css'] ?? '';
const storeCss = movedCss['/src/console/screens/store/store-screen.css'] ?? '';
const owners = import.meta.glob(
  [
    '/src/features/journey/ShareTrainerCardV2.tsx',
    '/src/features/journey/ShareTrainerCardZhoulia.tsx',
    '/src/features/asset-lab/GenerationsPokemonViewer.tsx',
    '/src/visual-assets/PokemonAssetImage.tsx',
    '/src/visual-assets/TypeBadge.tsx',
    '/src/features/collection/OwnedPokemonDetailPageReal.tsx',
    '/src/features/store/Premium2XpCartCheckout.tsx',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const owner = (name: string) =>
  Object.entries(owners).find(([path]) => path.endsWith(`/${name}`))?.[1] ?? '';
const menuScript =
  (
    import.meta.glob('/scripts/check-menu-layout.mjs', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
  )['/scripts/check-menu-layout.mjs'] ?? '';

/** O bloco do checkout de testes no CSS da loja (do primeiro `.store-cart-stage-` ao fim do arquivo). */
const storeCheckoutCss = (() => {
  const at = storeCss.indexOf('.store-cart-stage-checkout');
  return at < 0 ? '' : storeCss.slice(storeCss.lastIndexOf('/*', at));
})();

/** Os valores de `font`/`font-family` de um CSS (sem comentários). */
function fontValues(css: string): string[] {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...plain.matchAll(/(?:^|[;{\s])(font(?:-family)?):\s*([^;}]+)/g)].map(
    (m) => `${m[1]}: ${(m[2] ?? '').trim()}`,
  );
}
/** Toda família de fonte é um token: `var(--font-pixel|game|work)` (ou `inherit`). */
function onlyFontTokens(css: string): string[] {
  return fontValues(css).filter((decl) => {
    const value = decl.replace(/^font(?:-family)?:\s*/, '');
    if (value === 'inherit') return false;
    if (decl.startsWith('font-family')) return !/^var\(--font-(pixel|game|work)\)$/.test(value);
    return !/var\(--font-(pixel|game|work)\)$/.test(value) || /['"]/.test(value);
  });
}

describe('Task 2: os últimos CSS antigos viram arquivos do console (mesmo desenho)', () => {
  it('nenhum dos 53 CSS de eb11355 existe mais', () => {
    const survivors = existingCss.filter((file) =>
      (LEGACY_CSS as readonly string[]).includes(file),
    );
    expect(survivors).toEqual([]);
    expect(TASK2_PENDING).toEqual([]);
  });

  it('cada seletor que a marcação e o CI usam existe no arquivo novo', () => {
    expect(artCss).toMatch(/\.journey-card-v2 \{/);
    expect(artCss).toContain('.journey-card-v2-');
    expect(artCss).toMatch(/\.journey-zhoulia-card-png \{/);
    expect(viewerCss).toMatch(/\.generations-canvas \{/);
    expect(owner('GenerationsPokemonViewer.tsx')).toContain(
      "renderer.domElement.className = 'generations-canvas';",
    );
    for (const selector of [
      '.pokemon-type-badge {',
      '.pokemon-asset-placeholder {',
      '.pokemon-asset-pixel {',
    ]) {
      expect(assetsCss).toContain(selector);
    }
    expect(ownedCss).toMatch(/\.owned-detail-stage-actions \{[^}]*display: flex;/);
    expect(ownedCss).toContain('Ruling 1 — plaquinha MENU');
    expect(storeCss).toContain('.store-cart-stage-checkout {');
    expect(storeCss).toContain('.store-cart-stage-result {');
  });

  it('cada componente dono importa o arquivo novo (o checkout de testes usa o CSS da loja)', () => {
    const art = "import '../../console/screens/journey/trainer-card-art.css';";
    expect(owner('ShareTrainerCardV2.tsx')).toContain(art);
    expect(owner('ShareTrainerCardZhoulia.tsx')).toContain(art);
    expect(owner('GenerationsPokemonViewer.tsx')).toContain(
      "import '../../console/screens/pokedex/viewer-3d.css';",
    );
    expect(owner('PokemonAssetImage.tsx')).toContain("import '../console/visual-assets.css';");
    expect(owner('TypeBadge.tsx')).toContain("import '../console/visual-assets.css';");
    expect(owner('OwnedPokemonDetailPageReal.tsx')).toContain(
      "import '../../console/screens/collection/owned-detail.css';",
    );
    expect(owner('Premium2XpCartCheckout.tsx')).not.toMatch(/^import '[^']+\.css';$/m);
  });

  it('a arte do cartão: a exceção de cor da Jornada, sem moldura nem desfoque, fontes só por token', () => {
    expect(artCss.match(/#[0-9a-f]{3,8}\b/gi)?.length ?? 0).toBeGreaterThan(0);
    expect(artCss).not.toContain('backdrop-filter');
    expect(artCss).not.toContain('.journey-card-v2-backdrop');
    expect(fontValues(artCss).length).toBeGreaterThan(5);
    expect(onlyFontTokens(artCss)).toEqual([]);
    for (const gone of ['IBM Plex', 'Space Grotesk', 'system-ui', 'ui-monospace'])
      expect(artCss).not.toContain(gone);
  });

  it('placa em pixel no cartão nunca em negrito: toda regra com var(--font-pixel) tem peso de no máximo 400', () => {
    const blocks = [...artCss.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const pixel = blocks.filter((m) => (m[2] ?? '').includes('var(--font-pixel)'));
    expect(pixel.length).toBeGreaterThan(0);
    for (const m of pixel) {
      const body = m[2] ?? '';
      const weights = [
        ...[...body.matchAll(/font:\s*(\d{3})\s/g)].map((w) => Number(w[1])),
        ...[...body.matchAll(/font-weight:\s*(\d{3}|bold|bolder)/g)].map((w) =>
          /^\d+$/.test(w[1] ?? '') ? Number(w[1]) : 700,
        ),
      ];
      for (const weight of weights) expect(weight, (m[1] ?? '').trim()).toBeLessThanOrEqual(400);
    }
  });

  it('palco 3D, selos e reservas, e o checkout da loja: sem hex, sem rgba e fontes só por token', () => {
    expect(storeCheckoutCss).toContain('.store-cart-stage-result');
    for (const [name, css] of [
      ['viewer-3d.css', viewerCss],
      ['visual-assets.css', assetsCss],
      ['store checkout', storeCheckoutCss],
    ] as const) {
      expect(css.length, name).toBeGreaterThan(0);
      expect(css, name).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(css, name).not.toContain('rgba(');
      expect(onlyFontTokens(css), name).toEqual([]);
    }
    expect(storeCheckoutCss).toContain('var(--store-deep)');
    expect(storeCheckoutCss).toContain('var(--neon)');
    expect(storeCheckoutCss).toContain('var(--white)');
    expect(storeCheckoutCss).toMatch(/min-height: (4[4-9]|[5-9]\d)px/);
  });

  it('check:menu-layout lê a plaquinha MENU no owned-detail.css (mesmo assert)', () => {
    expect(menuScript).toContain('../src/console/screens/collection/owned-detail.css');
    expect(menuScript).toContain(
      String.raw`/\.owned-detail-stage-actions\s*\{[^}]*display:\s*flex/s.test(ownedDetailMenuCss)`,
    );
  });
});
