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

/** Os antigos que ainda carregam regra viva: a Task 2 os muda para o console e esvazia esta lista. */
const TASK2_PENDING: readonly string[] = [
  '/src/features/collection/owned-pokemon-detail-menu.css',
  '/src/features/journey/journey-trainer-card-v2.css',
  '/src/features/journey/journey-trainer-card-v2-reference-fixes.css',
  '/src/features/journey/journey-trainer-card-zhoulia.css',
  '/src/features/asset-lab/generations-viewer.css',
  '/src/visual-assets/pokemon-asset-image.css',
  '/src/visual-assets/type-assets.css',
  '/src/features/store/premium-2xp-checkout.css',
];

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
