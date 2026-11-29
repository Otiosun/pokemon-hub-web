import { describe, expect, it } from 'vitest';
import page from '../../../features/systems/SystemsPage.tsx?raw';
import statusStrip from '../collection/StatusStrip.tsx?raw';
import screen from './SystemsGuideScreen.tsx?raw';
import reading from './SystemsReading.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./systems-screen.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['./systems-screen.css'] ?? '';
// O CSS antigo da página (systems.css) sai: nenhum CSS sobra em src/features/systems/.
const oldCss = import.meta.glob('/src/features/systems/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});
// Os arquivos das telas dos Sistemas (fora os testes, que citam as palavras proibidas para procurá-las).
const systemsFiles = import.meta.glob(['./*.{ts,tsx,css}', '!./*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** Blocos `seletor { corpo }` mais internos (os de dentro de @media/@container também), sem comentários. */
function blocks(source: string): { selector: string; body: string }[] {
  return Array.from(
    source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g),
    (m) => ({ selector: (m[1] ?? '').trim(), body: m[2] ?? '' }),
  );
}

/** Os tamanhos em px de `font:` e `font-size:` de um bloco. */
function fontSizes(body: string): number[] {
  const sizes: number[] = [];
  for (const m of body.matchAll(/font(?:-size)?\s*:\s*([^;]+)/g)) {
    for (const px of (m[1] ?? '').matchAll(/(\d+(?:\.\d+)?)px/g)) sizes.push(Number(px[1]));
  }
  return sizes;
}

/** Alguma sombra com desfoque (3º comprimento diferente de zero)? */
function blurredShadow(body: string): boolean {
  for (const m of body.matchAll(/box-shadow\s*:\s*([^;]+)/g)) {
    for (const shadow of (m[1] ?? '').split(/,(?![^(]*\))/)) {
      const lengths = shadow.match(/-?\d+(?:\.\d+)?(?:px)?/g) ?? [];
      if (lengths.length >= 3 && Number.parseFloat(lengths[2] ?? '0') !== 0) return true;
    }
  }
  return false;
}

/** O corpo de cada `@media (max-width: 899px) { … }` (com os blocos de dentro). */
function mediaBodies(source: string, query: string): string[] {
  const bodies: string[] = [];
  let at = source.indexOf(query);
  while (at >= 0) {
    const open = source.indexOf('{', at);
    let depth = 0;
    let end = open;
    for (; end < source.length; end += 1) {
      if (source[end] === '{') depth += 1;
      if (source[end] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    bodies.push(source.slice(open + 1, end));
    at = source.indexOf(query, end);
  }
  return bodies;
}

describe('SISTEMAS: a página reescrita', () => {
  it('exporta as 4 telas de sempre, sem a moldura antiga', () => {
    for (const name of ['SystemsPage', 'ProfessionsPage', 'ProgressionPage', 'TrainingPage']) {
      expect(page, name).toMatch(new RegExp(`export function ${name}\\(`));
    }
    for (const gone of [
      'HubModuleHeader',
      'systems.css',
      'padStart',
      'onError={(event) => { event.currentTarget.hidden',
    ]) {
      expect(page, gone).not.toContain(gone);
    }
    expect(Object.keys(oldCss)).toHaveLength(0);
  });

  it('a faixa conhece a tela dos Sistemas', () => {
    expect(statusStrip).toMatch(/export type StripKind =[^;]*'systems'/);
  });
});

describe('SISTEMAS: contrato da tela', () => {
  it('lista → página no padrão da loja, ◀ ▶ sem dar a volta e uma só região de status', () => {
    for (const name of [
      'screenTransition',
      'rememberScreenItem',
      'readScreenItem',
      'pageNeighbors',
      'pageCounter',
      'useConsoleChrome',
      'useScreenMore',
      'focusCursor',
      'data-console-back',
      "sfx.play('page')",
      "kind: 'page'",
    ]) {
      expect(screen, name).toContain(name);
    }
    expect(screen.match(/role="status"/g) ?? []).toHaveLength(1);
    expect(reading).not.toContain('role="status"');
    // os guias do índice são links com o pai conhecido (B volta ao índice pelo histórico)
    expect(screen).toContain('data-hub-parent="/sistemas"');
    // a trava de 250 ms contra o ◀ ▶ segurado
    expect(screen).toMatch(/250/);
  });

  it('a arte da página: quadro parado em movimento reduzido, tamanho de verdade e a marca quando falha', () => {
    const art = `${screen}\n${reading}`;
    expect(art).toContain('prefers-reduced-motion');
    expect(reading).toContain('<picture');
    expect(reading).toMatch(/<source[^>]*media=/);
    // só a arte fora da primeira tela (o 2º bloco) espera a rolagem; a da página aberta carrega já
    expect(reading).toContain("lazy={side === 'right'}");
    expect(reading).toContain('onError');
    expect(reading).toMatch(/width=\{/);
    expect(reading).toMatch(/height=\{/);
    // a página vira com ◀ ▶ nos itens de leitura, e a leitura do cursor é em ordem
    expect(reading).toContain('data-cursor-adjust');
    expect(reading).toContain('data-cursor-cols="reading"');
  });

  it('nenhum endereço externo e nenhum número com zero à esquerda nos arquivos da tela', () => {
    for (const [name, source] of Object.entries(systemsFiles)) {
      expect(source, name).not.toContain('http');
      expect(source, name).not.toContain('padStart');
    }
  });
});

describe('SISTEMAS: o CSS segue a DA', () => {
  it('tokens, sem desfoque nem degradê, letra de jogo ≥ 15px', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toContain('blur(');
    expect(css).not.toContain('gradient');
    for (const block of blocks(css)) {
      expect(blurredShadow(block.body), block.selector).toBe(false);
      if (block.body.includes('var(--font-game)')) {
        for (const size of fontSizes(block.body))
          expect(size, block.selector).toBeGreaterThanOrEqual(15);
      }
    }
  });

  it('nada preso no celular; os cartões param inteiros; os títulos quebram', () => {
    for (const body of mediaBodies(css, '@media (max-width: 899px)')) {
      expect(body).not.toMatch(/position:\s*sticky/);
    }
    expect(css).not.toMatch(/position:\s*sticky/);
    expect(css).toMatch(/\.sys-card[^{]*\{[^}]*scroll-margin/);
    expect(css).toMatch(/\.sys-read[^{]*\{[^}]*scroll-margin/);
    expect(css).toMatch(/title[^{]*\{[^}]*overflow-wrap:\s*anywhere/);
    // nada de altura amarrada à tela (esticar/empurrar)
    expect(css).not.toMatch(/min-height:\s*\d+(?:dvh|vh|svh)/);
    expect(css).not.toMatch(/min-height:\s*100%/);
  });
});

describe('SISTEMAS: portão r1 (largura, página curta, virar, avisos, artes)', () => {
  const body = (selector: string) =>
    blocks(css)
      .filter((block) => block.selector.split(',').some((part) => part.trim() === selector))
      .map((block) => block.body)
      .join(String.fromCharCode(10));

  it('A1: nada rola de lado — barra em grade 1fr · contador · 1fr e, estreita, só ◀ / ▶ em 44px', () => {
    expect(body('.sys-turn')).toMatch(/display:\s*grid/);
    expect(body('.sys-turn')).toMatch(
      /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+minmax\(0,\s*1fr\)/,
    );
    expect(body('.sys-turn')).not.toMatch(/flex/);
    expect(body('.sys-flow')).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    // abaixo de 380px de tela, a palavra sai e o botão é um quadrado de 44px
    const narrow = mediaBodies(css, '@container systems (max-width: 379px)').join(
      String.fromCharCode(10),
    );
    expect(narrow).toMatch(/\.sys-turn-word\s*\{[^}]*display:\s*none/);
    expect(narrow).toMatch(/\.sys-turn-btn\s*\{[^}]*width:\s*44px/);
    expect(body('.sys-turn-btn')).toMatch(/min-width:\s*44px/);
    expect(body('.sys-turn-btn')).toMatch(/max-width:\s*100%/);
    // o nome acessível não depende da palavra escondida
    expect(reading).toContain('aria-label="Página anterior"');
    expect(reading).toContain('aria-label="Próxima página"');
    expect(reading).toContain('<PlateText text="PRÓXIMA" />');
    expect(reading).toContain('<PlateText text="ANTERIOR" />');
  });

  it('A2: página sem arte não desenha moldura vazia (selo ao lado do título; a falha vira faixa de 64px)', () => {
    expect(css).not.toMatch(/aspect-ratio:\s*4\s*\/\s*3/);
    expect(body('.sys-frame.is-mark')).toMatch(/height:\s*64px/);
    expect(body('.sys-frame.is-mark')).toMatch(/float:\s*none/);
    expect(reading).toContain('sys-badge');
    expect(reading).not.toMatch(/page\.xp \? null : \(/);
  });

  it('A3/A5/A8: sem a faixa vazia; contador na barra; seções; status só "Página N de M"; dica de toque', () => {
    expect(screen).not.toContain('StatusStrip');
    expect(screen).toContain('guideBarTitle(');
    expect(screen).toContain('guideSections(');
    expect(screen).toContain('pageStatus(');
    expect(screen).toContain("['◀ ▶', 'página', 'touch']");
    expect(screen).not.toContain('sentenceCase');
    expect(reading).not.toContain('sentenceCase');
  });

  it('A7: modificadoras não viram; trava só para tecla segurada; abrir não arma a trava; ◀ ▶ nos botões', () => {
    expect(screen).toMatch(
      /event\.altKey \|\| event\.ctrlKey \|\| event\.metaKey \|\| event\.shiftKey/,
    );
    expect(screen).toContain('event.repeat');
    expect(screen).toMatch(/if \(held && now - lastTurnRef\.current < TURN_MS\) return;/);
    const openFrom = screen.slice(screen.indexOf('const openFrom'), screen.indexOf('const back'));
    expect(openFrom).not.toContain('lastTurnRef');
    const nav = reading.slice(reading.indexOf('<nav className="sys-turn"'));
    expect(nav.match(/data-cursor-adjust="x"/g) ?? []).toHaveLength(2);
  });

  it('A9: arte animada com ❚❚/▶ que troca para o quadro parado, e a versão leve em WebP', () => {
    expect(reading).toContain('aria-label="Pausar animação"');
    expect(reading).toContain('aria-pressed={paused}');
    expect(reading).toMatch(/still && paused \?/);
    expect(reading).toMatch(/<source srcSet=\{art\.anim\} type="image\/webp"/);
    const reduced = mediaBodies(css, '@media (prefers-reduced-motion: reduce)').join(
      String.fromCharCode(10),
    );
    expect(reduced).toMatch(/\.sys-anim-key\s*\{[^}]*display:\s*none/);
    expect(body('.sys-anim-key')).toMatch(/width:\s*44px/);
    expect(body('.sys-anim-key')).toMatch(/height:\s*44px/);
  });
});

describe('portão r2 da etapa 6 (B5, B7, B10, M2)', () => {
  it('B7: com o cursor num botão de virar (ou na ❚❚), a dica "◀ ▶ página" de toque continua', () => {
    const hints = screen.slice(screen.indexOf('const pageHints'), screen.indexOf('[hintA]);'));
    expect(hints).toMatch(
      /consoleHints\(\s*\['◀ ▶', 'página'\],\s*\['◀ ▶', 'página', 'touch'\],\s*\['A', hintA\],\s*\['B', 'voltar'\],?\s*\)/,
    );
  });

  it('M2/C47: o h1 escondido diz o guia e a página (nunca o "PÁG. 3/12" da barra; o número só no status)', () => {
    expect(screen).toContain('guideHeading(guide, page)');
    expect(screen).not.toMatch(/<h1 className="cs-sr">\{title\}<\/h1>/);
  });

  it('B10: o artigo da página tem o título em caixa de frase', () => {
    expect(reading).toContain(
      '<article className="sys-sub sys-page" aria-label={readingTitle(page.title)}>',
    );
  });

  it('B5: o LCD da página aberta sabe a posição (sem fato, "Página N de M")', () => {
    expect(screen).toMatch(/pageCard\(page, \{ index: turn\.index, total: turn\.total \}\)/);
    expect(reading).toMatch(/pageCard\(page, position\)/);
  });
});

describe('etapa 8, Task 5 (C43): a tela dos Sistemas sem cópias', () => {
  it('a dica do B vem de consoleRules (não uma cópia local)', () => {
    expect(screen).not.toContain('function backHint');
    expect(screen).toMatch(/import \{[^}]*\bbackHint\b[^}]*\} from '\.\.\/\.\.\/consoleRules'/);
  });

  it('o verbo do A é lido num lugar só (o foco e o desenho chamam a mesma leitura)', () => {
    expect(screen.match(/dataset\.hintA/g) ?? []).toHaveLength(1);
  });
});
