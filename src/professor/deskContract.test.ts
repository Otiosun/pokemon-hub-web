import { describe, expect, it } from 'vitest';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./admin.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['./admin.css'] ?? '';

const sources = import.meta.glob(['./*.ts', './*.tsx', '!./*.test.ts', '!./*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const source = (name: string) => sources[`./${name}`] ?? '';

const adminPage =
  (
    import.meta.glob('/src/features/admin/AdminPage.tsx', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
  )['/src/features/admin/AdminPage.tsx'] ?? '';

const oldCss = import.meta.glob('/src/features/admin/admin-page.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** As regras do CSS (seletor + corpo), sem os comentários. */
function rules(text: string): { selector: string; body: string }[] {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: { selector: string; body: string }[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of clean.matchAll(re)) {
    out.push({ selector: (match[1] ?? '').trim(), body: match[2] ?? '' });
  }
  return out;
}

describe('admin.css — a mesa não se mexe e só usa tokens', () => {
  it('existe e tem conteúdo', () => {
    expect(css.length).toBeGreaterThan(500);
  });

  it('nenhuma cor solta, desfoque, degradê ou movimento', () => {
    // a única medida de tela permitida: o teto da coluna presa da Equipe no computador (portão r2, D8)
    const clean = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace('max-height: calc(100vh - 32px);', '');
    expect(clean).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(clean).not.toMatch(/rgba?\(|hsla?\(/i);
    expect(clean).not.toContain('blur(');
    expect(clean).not.toMatch(/gradient/i);
    expect(clean).not.toMatch(/animation/i);
    expect(clean).not.toContain('@keyframes');
    expect(clean).not.toMatch(/transition/i);
    expect(clean).not.toMatch(/\d(?:[sdl]?vh|cqh)\b/);
  });

  it('sombra sempre dura (sem desfoque)', () => {
    const shadows = [...css.matchAll(/box-shadow\s*:\s*([^;]+);/g)].map((m) => m[1] ?? '');
    expect(shadows.length).toBeGreaterThan(0);
    for (const shadow of shadows) {
      if (shadow.trim() === 'none') continue;
      for (const part of shadow.split(',')) {
        const lengths = part.replace(/var\([^)]*\)/g, '').match(/-?\d*\.?\d+(?:px|em)?/g) ?? [];
        // x, y e (se houver) desfoque 0
        if (lengths.length >= 3) expect(Number.parseFloat(lengths[2] ?? '0')).toBe(0);
      }
    }
  });

  it('só as fontes do Hub: Press Start (pixel) e Atkinson (trabalho)', () => {
    const families = [...css.matchAll(/font-family\s*:\s*([^;]+);/g)].map((m) =>
      (m[1] ?? '').trim(),
    );
    expect(families.length).toBeGreaterThan(0);
    for (const family of families) expect(family).toMatch(/^var\(--font-(pixel|work)\)$/);
    expect(css).not.toMatch(/(^|[;{\s])font\s*:/);
    expect(css).not.toMatch(/italic/);
  });

  it('letra mínima: 14px no texto de trabalho, 10px no pixel (9px só no menu do celular)', () => {
    const phoneStart = css.indexOf('@media (max-width: 899px)');
    expect(phoneStart).toBeGreaterThan(-1);
    const check = (text: string, pixelMin: number) => {
      for (const { selector, body } of rules(text)) {
        const size = body.match(/font-size\s*:\s*(\d+(?:\.\d+)?)px/);
        if (!size) continue;
        const px = Number(size[1]);
        const pixel = body.includes('var(--font-pixel)');
        expect(px, `${selector}: ${px}px`).toBeGreaterThanOrEqual(pixel ? pixelMin : 14);
        if (pixel && px < 10) expect(selector, `${selector}: ${px}px`).toContain('.pd-nav-name');
      }
    };
    check(css.slice(0, phoneStart), 10);
    check(css.slice(phoneStart), 9);
    expect(css).not.toMatch(/font-size\s*:\s*[\d.]+(?:rem|em)/);
  });

  it('placas em Press Start com 12px; exceções nomeadas: menu, abas, selos e menu do celular', () => {
    // exceções: o menu lateral (10px), as abas (10px) e os selos (DONO/EQUIPE, LIBERADO/SEM ACESSO, 10px);
    // no celular, o nome do módulo no menu desce a 9px
    const EXCEPTIONS = ['.pd-nav-name', '.pd-tab', '.pd-seal', '.pd-card-state'];
    const pixelRules = rules(css).filter((rule) => rule.body.includes('var(--font-pixel)'));
    expect(pixelRules.length).toBeGreaterThan(5);
    for (const { selector, body } of pixelRules) {
      const size = body.match(/font-size\s*:\s*(\d+(?:\.\d+)?)px/);
      expect(size, `${selector} sem font-size`).not.toBeNull();
      const px = Number(size?.[1]);
      const exception = EXCEPTIONS.some((name) =>
        selector.split(',').every((s) => s.trim().startsWith(name)),
      );
      if (exception)
        expect(px, selector).toBeGreaterThanOrEqual(selector.includes('.pd-nav-name') ? 9 : 10);
      else expect(px, selector).toBeGreaterThanOrEqual(12);
    }
  });

  it('menu recolhido no celular: <details> nativo, ≥ 44px, aberto à força só no computador', () => {
    const summary = rules(css).find((rule) => rule.selector === '.pd-nav-summary');
    expect(summary?.body).toContain('min-height: 44px');
    const desktop = css.indexOf('@media (min-width: 900px)');
    expect(desktop).toBeGreaterThan(-1);
    const block = css.slice(desktop, css.indexOf('@media (max-width: 899px)'));
    expect(block).toContain('@supports selector(::details-content)');
    expect(block).toMatch(/\.pd-nav-fold::details-content\s*\{[^}]*content-visibility:\s*visible/);
    expect(block).toMatch(/\.pd-nav-summary\s*\{[^}]*display:\s*none/);
    expect(source('ProfessorDesk.tsx')).not.toMatch(
      /matchMedia|getBoundingClientRect|ResizeObserver|\.open\s*=/,
    );
  });

  it('o motivo do diálogo não tem rolagem própria: a camada rola o diálogo inteiro', () => {
    const reason = rules(css).filter((rule) => rule.selector.includes('.pd-confirm-reason'));
    expect(reason.length).toBeGreaterThan(0);
    for (const rule of reason) expect(rule.body).not.toMatch(/max-height|overflow/);
    const layer = rules(css).find((rule) => rule.selector === '.pd-confirm-layer');
    expect(layer?.body).toMatch(/overflow-y\s*:\s*auto/);
  });

  it('foco visível com contorno e controles de pelo menos 44px', () => {
    // `:not(:focus-visible)` é o contrário (esconder o "pular", tirar o contorno do foco por script)
    const focus = rules(css).filter((rule) =>
      rule.selector.replaceAll(':not(:focus-visible)', '').includes(':focus-visible'),
    );
    expect(focus.length).toBeGreaterThan(0);
    for (const rule of focus) expect(rule.body).toMatch(/outline\s*:/);
    expect(css).toContain('min-height: 44px');
  });
});

/** O CSS sem os blocos `@media (hover: hover) { … }` (chaves balanceadas). */
function withoutHoverMedia(text: string): string {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, '');
  let out = '';
  let index = 0;
  for (;;) {
    const start = clean.indexOf('@media (hover: hover)', index);
    if (start === -1) return out + clean.slice(index);
    out += clean.slice(index, start);
    let depth = 0;
    let cursor = clean.indexOf('{', start);
    for (; cursor < clean.length; cursor += 1) {
      if (clean[cursor] === '{') depth += 1;
      else if (clean[cursor] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    index = cursor + 1;
  }
}

describe('admin.css — estados parados (portão r1)', () => {
  it('todo :hover mora dentro de @media (hover: hover) (o toque não deixa nada preso)', () => {
    expect(css).toContain('@media (hover: hover)');
    expect(withoutHoverMedia(css)).not.toContain(':hover');
  });

  it('botões: :active sem sombra ou afundado; hover dos cheios com um tom mais escuro de token', () => {
    const active = rules(css).filter((rule) =>
      /\.pd-btn(?:-go|-danger)?:active/.test(rule.selector),
    );
    expect(active.length).toBeGreaterThan(0);
    for (const rule of active) {
      expect(rule.body).toMatch(/box-shadow\s*:\s*(none|inset 2px 2px 0 var\(--ink\))/);
    }
    const go = rules(css).find((rule) => rule.selector === '.pd-btn-go:hover');
    expect(go?.body).toMatch(
      /background\s*:\s*color-mix\(in srgb, var\(--teal\) \d+%, var\(--ink\)\)/,
    );
    const danger = rules(css).find((rule) => rule.selector === '.pd-btn-danger:hover');
    expect(danger?.body).toContain('var(--red-dark)');
  });

  it('abas: hover em creme; a aberta com a faixa vermelha de 4px no topo, numa regra só', () => {
    const hover = rules(css).find((rule) => rule.selector === '.pd-tab:hover');
    expect(hover?.body).toContain('background: var(--cream)');
    const open = rules(css).filter((rule) => rule.selector === '.pd-tab[aria-selected="true"]');
    expect(open.length).toBe(1);
    expect(open[0]?.body).toContain('box-shadow: inset 0 4px 0 var(--red-ui)');
    expect(css).not.toMatch(/aria-selected="true"\][^{]*\{[^}]*var\(--teal\)/);
  });

  it('texto teal nunca fica sobre creme no hover (4,0:1): lista e resultado da Premium seguem brancos', () => {
    for (const selector of ['.pd-row:hover', '.pd-premium-result:hover']) {
      const rule = rules(css).find((entry) => entry.selector === selector);
      expect(rule, selector).toBeDefined();
      expect(rule?.body, selector).not.toContain('var(--cream)');
    }
  });

  it('a placa da Central é um link de 44px', () => {
    const brand = rules(css).find((rule) => rule.selector === '.pd-brand');
    expect(brand?.body).toContain('min-height: 44px');
    expect(brand?.body).toContain('text-decoration: none');
  });
});

describe('peças da Central', () => {
  it('o diálogo prende o fundo, trava o SIM e guarda a trava num ref', () => {
    const confirm = source('DeskConfirm.tsx');
    expect(confirm).toContain('inert');
    expect(confirm).toContain('createActionLatch');
    expect(confirm).toContain('useRef');
    // a trava nasce uma vez só (nada de uma trava nova a cada renderização)
    expect(confirm).not.toMatch(/useRef\(\s*createActionLatch\(\)\s*\)/);
  });

  it('o botão da FM troca de nome e não usa aria-pressed (regra da etapa 6)', () => {
    const fm = source('DeskFm.tsx');
    expect(fm).not.toContain('aria-pressed');
    expect(fm).toContain('Pausar música');
    expect(fm).toContain('Tocar música');
  });

  it('toda placa em Press Start passa pelo PlateText', () => {
    const desk = source('ProfessorDesk.tsx');
    expect(desk).toContain('<PlateText text="CENTRAL DO PROFESSOR" />');
    expect(desk).toContain('<PlateText text="PREMIUM" />');
    expect(desk).toMatch(/<PlateText text=\{access\.owner \? 'DONO' : 'EQUIPE'\} \/>/);
    expect(adminPage).toContain('<PlateText text="CENTRAL PREMIUM" />');
    expect(adminPage).toMatch(/<PlateText text=\{open \? 'LIBERADO' : 'SEM ACESSO'\} \/>/);
    expect(adminPage).toContain('<PlateText text={premium.badge} />');
  });

  it('nenhuma peça fala com a rede nem formata número com zero à esquerda', () => {
    const names = Object.keys(sources);
    expect(names).toContain('./ProfessorDesk.tsx');
    expect(names).toContain('./DeskGate.tsx');
    for (const [name, text] of Object.entries(sources)) {
      expect(text, name).not.toContain('fetch(');
      expect(text, name).not.toContain('/api/');
      expect(text, name).not.toContain('padStart');
      expect(text, name).not.toContain('http');
    }
  });

  it('a mesa não tem o gatilho do menu do Hub', () => {
    expect(source('ProfessorDesk.tsx')).not.toContain('HubMenuTrigger');
  });

  it('o CSS antigo da página do ADM foi apagado', () => {
    expect(Object.keys(oldCss)).toEqual([]);
  });
});

const raw = (path: string) =>
  (
    import.meta.glob(
      [
        '/src/features/admin/AdminPlayersPage.tsx',
        '/src/features/admin/AdminContentPage.tsx',
        '/src/professor/DeskFm.tsx',
        '/scripts/devMockAdminData.mjs',
      ],
      { query: '?raw', import: 'default', eager: true },
    ) as Record<string, string>
  )[path] ?? '';

describe('portão r1 — cabeçalho, textos e formulários', () => {
  it('rádio do cabeçalho: botão só de ícone (▶/❚❚) de 44px, com o nome em texto escondido', () => {
    const fm = raw('/src/professor/DeskFm.tsx');
    expect(fm).toContain("{playing ? '❚❚' : '▶'}");
    expect(fm).toMatch(
      /<span className="pd-sr">\{playing \? 'Pausar música' : 'Tocar música'\}<\/span>/,
    );
    const toggle = rules(css).find((rule) => rule.selector === '.pd-fm-toggle');
    expect(toggle?.body).toContain('min-width: 44px');
  });

  it('celular: o nome da faixa ganha linha própria (inteiro); o ▶/❚❚ e o VOLTAR dividem a de baixo', () => {
    const phone = css.slice(css.indexOf('/* ── celular (< 900px): o menu vira lista'));
    expect(phone).toMatch(/\.pd-fm \{[^}]*display: contents/);
    expect(phone).toMatch(/\.pd-fm-track \{[^}]*flex: 1 1 100%;[^}]*white-space: normal/);
    expect(phone).toMatch(/\.pd-back \{[^}]*margin-left: auto/);
  });

  it('computador: o nome inteiro da faixa à vista, quebrando nas palavras (etapa 8, D5)', () => {
    expect(raw('/src/professor/DeskFm.tsx')).toMatch(/<span className="pd-fm-track">/);
    const track = rules(css).find((rule) => rule.selector === '.pd-fm-track');
    expect(track?.body).not.toContain('text-overflow');
    expect(track?.body).not.toContain('nowrap');
    expect(track?.body).not.toMatch(/overflow: hidden/);
    expect(track?.body).toContain('overflow-wrap: break-word');
  });

  it('DAR/TIRAR e outras escolhas não esticam (alinhadas no topo)', () => {
    const row = rules(css).find((rule) => rule.selector === '.pd-choice-row');
    expect(row?.body).toContain('align-items: flex-start');
  });

  it('Manual: o botão de cada módulo fica preso ao pé do cartão', () => {
    const module = rules(css).find((rule) => rule.selector === '.pd-guide-module');
    expect(module?.body).toContain('flex-direction: column');
    const open = rules(css).find((rule) => rule.selector === '.pd-guide-open');
    expect(open?.body).toContain('margin-top: auto');
  });

  it('celular: o cartão de jogador mostra a seta "›"', () => {
    const phone = css.slice(css.indexOf('/* ── celular (< 900px): jogadores e ficha'));
    expect(phone).not.toMatch(/\.pd-row-arrow \{[^}]*display: none/);
  });

  it('Jogadores: o painel e o campo não repetem "busca"', () => {
    const players = raw('/src/features/admin/AdminPlayersPage.tsx');
    expect(players).not.toContain('title="BUSCA"');
    expect(players).not.toContain('BUSCAR TREINADOR');
  });

  it('Conteúdo: o motivo não parece já preenchido', () => {
    expect(raw('/src/features/admin/AdminContentPage.tsx')).not.toContain(
      'placeholder="Motivo administrativo"',
    );
  });

  it('dados de exemplo com acentos e efeitos com nome de verdade', () => {
    const mock = raw('/scripts/devMockAdminData.mjs');
    expect(mock.length).toBeGreaterThan(100);
    expect(mock).not.toMatch(/Atualizacao|Lancamento|efeito-desconhecido/);
    expect(mock).toContain('Atualização de inverno');
    expect(mock).toContain('Lançamento');
  });
});

describe('portão r1 — nenhuma classe da mesa sem regra', () => {
  const tsx = import.meta.glob(
    ['/src/professor/**/*.tsx', '/src/features/admin/*.tsx', '!/src/**/*.test.tsx'],
    { query: '?raw', import: 'default', eager: true },
  ) as Record<string, string>;

  it('toda classe pd-… usada num className tem regra no admin.css', () => {
    const used = new Set<string>();
    for (const text of Object.values(tsx)) {
      for (const attr of text.matchAll(/className=(?:"([^"]*)"|\{([^}]*)\})/g)) {
        for (const name of (attr[1] ?? attr[2] ?? '').matchAll(/\bpd-[a-z0-9-]+/g)) {
          used.add(name[0]);
        }
      }
    }
    expect(used.size).toBeGreaterThan(50);
    const missing = [...used].filter((name) => !new RegExp(`.${name}(?![a-z0-9-])`).test(css));
    expect(missing).toEqual([]);
  });
});

describe('portão r1 — ícones do MENU do console com width/height (32×32, o tamanho natural)', () => {
  const consoleSources = import.meta.glob(
    ['/src/components/HubNavigation.tsx', '/src/console/ConsoleShell.tsx'],
    { query: '?raw', import: 'default', eager: true },
  ) as Record<string, string>;

  it('todo <img> do MENU e do teclado de atalhos declara width e height', () => {
    expect(Object.keys(consoleSources)).toHaveLength(2);
    for (const [name, text] of Object.entries(consoleSources)) {
      const imgs = text.match(/<img\b[^>]*>/g) ?? [];
      expect(imgs.length, name).toBeGreaterThan(0);
      for (const img of imgs) {
        expect(img, name).toContain('width={32}');
        expect(img, name).toContain('height={32}');
      }
    }
  });
});

describe('portão r2 — acentos, cartões e cabeçalho deitado', () => {
  it('acentos de pixel da mesa em px inteiros (o til de NÃO não sai picotado) e botão com folga em cima', () => {
    expect(css).toMatch(
      /\.pd \.pt-mark,\s*\.pd-confirm-layer \.pt-mark \{\s*--pt-u: round\(nearest, 0\.125em, 1px\);/,
    );
    for (const mark of ['acute', 'grave', 'circ', 'tilde', 'cedilla']) {
      expect(css).toContain(`.pd-confirm-layer .pt-mark[data-mark="${mark}"]::before`);
    }
    const btn = rules(css).find((rule) => rule.selector === '.pd-btn');
    expect(btn?.body).toMatch(/padding: 4px 16px;/);
  });

  it('cartões de número: o valor fica no topo, mesmo se o vizinho quebra a linha', () => {
    const stat = rules(css).find((rule) => rule.selector === '.pd-stat');
    expect(stat?.body).toContain('align-content: start');
  });

  it('cartão do início: o nome do módulo guarda 16px até o selo', () => {
    const name = rules(css).find((rule) => rule.selector === '.pd-card-name');
    // r3 (E2): sem padding-right; quem dá o respiro é o column-gap do cabeçalho (16px, 12px abaixo de 400px)
    expect(name?.body).not.toContain('padding-right');
    const head = rules(css).find((rule) => rule.selector === '.pd-card-head');
    expect(head?.body).toMatch(/column-gap: 16px;/);
    expect(css).toMatch(/@media \(max-width: 399px\) \{\s*\.pd-card-head \{\s*column-gap: 12px;/);
    // a 390 o ícone, o nome de 15 letras e o selo cabem numa linha só
    expect(css).toMatch(/@media \(max-width: 399px\) \{[^@]*\.pd-card \{\s*padding-inline: 10px;/);
  });

  it('deitado (600–899px, tela baixa): cabeçalho numa linha, sem a contagem de permissões', () => {
    const band = css.slice(
      css.indexOf('@media (min-width: 600px) and (max-width: 899px) and (max-height: 500px)') + 1,
    );
    expect(band.length).toBeGreaterThan(1);
    // r3 (E6): a contagem some só para quem enxerga; o leitor de tela continua lendo
    expect(band).not.toMatch(/\.pd-who-grants \{[^}]*display: none/);
    expect(band).toMatch(/^[^@]*\.pd-who-grants \{[^}]*clip-path: inset\(50%\);/);
    expect(band).toMatch(/^[^@]*\.pd-head-end \{[^}]*width: auto;/);
  });
});

describe('portão r3 — placa em pixel nunca parte palavra; coluna presa e menores', () => {
  it('toda regra com Press Start usa overflow-wrap: normal (nada herda anywhere)', () => {
    const pixel = rules(css).filter((rule) => rule.body.includes('--font-pixel'));
    expect(pixel.length).toBeGreaterThan(10);
    for (const rule of pixel) {
      expect(rule.body, rule.selector).toMatch(/overflow-wrap: normal;/);
    }
    const btn = rules(css).find((rule) => rule.selector === '.pd-btn');
    expect(btn?.body).toContain('word-break: normal;');
  });

  it('MARCAR/LIMPAR ENCONTRADOS: linha própria abaixo da busca, 100% da largura no celular', () => {
    const tools = rules(css).find((rule) => rule.selector === '.pd-team-tools');
    expect(tools?.body).not.toMatch(/grid-template-columns: minmax\(0, 1fr\) auto/);
    expect(css).not.toMatch(/\.pd-team-tool-buttons \.pd-btn \{[^}]*12em/);
    expect(css).toMatch(/\.pd-team-tool-buttons \.pd-btn \{\s*flex: 1 1 100%;/);
  });

  it('coluna presa da Equipe: folga de 4px nos quatro lados (o foco não é cortado)', () => {
    const side = css.slice(css.indexOf('@media (min-width: 900px) {\n  .pd-team-side'));
    expect(side).toMatch(/padding: 4px;/);
    expect(side).toMatch(/margin: -4px;/);
  });

  it('menores: ajuda das operações em 14px e selo RECEPÇÃO com +1px de padding vertical', () => {
    const help = rules(css).find((rule) => rule.selector === '.pd-team-ops-help');
    expect(help?.body).toContain('font-size: 14px');
    const seal = rules(css).find((rule) => rule.selector === '.pd-team-person-line .pd-seal');
    expect(seal?.body).toContain('padding-block: 4px');
  });
});

describe('etapa 8, Task 6 — menores da arte r4', () => {
  it('portão final, arte 6: o selo fica na 1ª linha — o nome quebra antes, entre palavras', () => {
    const name = rules(css).find((rule) => rule.selector === '.pd-card-name');
    expect(name?.body).toContain('min-width: 0');
    expect(name?.body).toContain('width: min-content');
    expect(name?.body).toContain('white-space: normal');
    expect(name?.body).toContain('overflow-wrap: normal');
    expect(name?.body).toContain('margin-top: calc((32px - 1.6em) / 2)');
    const head = rules(css).find((rule) => rule.selector === '.pd-card-head');
    expect(head?.body).toContain('align-items: flex-start');
    const seal = rules(css).find((rule) => rule.selector === '.pd-card-state');
    // o selo de 24px (10px × 1.6 + 2 × 2px + 2 × 2px) no meio da faixa de 32px do ícone
    expect(seal?.body).toContain('margin-top: 4px');
  });

  it('D1: o selo LIBERADO que desce fica à direita do cartão', () => {
    const seal = rules(css).find((rule) => rule.selector === '.pd-card-state');
    expect(seal?.body).toContain('margin-left: auto');
  });

  it('D2 → portão final, arte 7: a 360 ou menos o ABRIR que cabe fica na linha da contagem; o que não cabe desce à direita', () => {
    expect(css).not.toMatch(/@media \(max-width: 360px\) \{\s*\.pd-card-foot/);
    const foot = rules(css).find((rule) => rule.selector === '.pd-card-foot');
    expect(foot?.body).toContain('flex-wrap: wrap');
    expect(foot?.body).toContain('justify-content: space-between');
    const cta = rules(css).find((rule) => rule.selector === '.pd-card-cta');
    expect(cta?.body).toContain('margin-left: auto');
    expect(cta?.body).toContain('white-space: nowrap');
  });

  it('D3: no computador MARCAR e LIMPAR ENCONTRADOS dividem a largura da busca (mesmas guias)', () => {
    const btn = rules(css).find((rule) => rule.selector === '.pd-team-tool-buttons .pd-btn');
    expect(btn?.body).toMatch(/flex: 1 1 0;/);
  });
});

describe('etapa 8 — a base nova não muda o título da mesa', () => {
  it('.pd-title guarda o -0.065em que a regra h1 do styles.css antigo lhe dava (Task 2)', () => {
    const title = rules(css).find((rule) => rule.selector === '.pd-title');
    expect(title?.body).toContain('letter-spacing: -0.065em');
  });
});
