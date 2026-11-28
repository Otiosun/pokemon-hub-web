import { describe, expect, it } from 'vitest';
import page from '../../../features/journey/JourneyPageV2.tsx?raw';
import kanto from '../../../features/journey/ShareTrainerCardV2.tsx?raw';
import zhoulia from '../../../features/journey/ShareTrainerCardZhoulia.tsx?raw';
import inputSource from '../../useConsoleInput.ts?raw';
import frame from './TrainerCardFrame.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(
  [
    './trainer-card-frame.css',
    // a arte dos três journey-trainer-card-*.css antigos, agora num arquivo do console (etapa 8, Task 2)
    './trainer-card-art.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const frameCss = cssFiles['./trainer-card-frame.css'] ?? '';
/** O CSS da moldura com as condições `@container` numa linha só (o formatador quebra as longas). */
const flatCss = frameCss.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+/g, ' ');
const artCss = cssFiles['./trainer-card-art.css'];

// O CI do Trainer Card (scripts/trainer-card-modal-uat.tsx) procura estas classes na marcação.
const ZHOULIA_CLASSES = [
  'dialog',
  'stage',
  'png',
  'status',
  'actions',
  'download',
  'dismiss',
  'close',
];

describe('Trainer Card na moldura do console', () => {
  it('os dois cartões usam a moldura (o cartão, o compositor e a emissão continuam)', () => {
    for (const source of [kanto, zhoulia]) {
      expect(source).toContain("from '../../console/screens/journey/TrainerCardFrame'");
      expect(source).toMatch(/<TrainerCardFrame\b/);
      expect(source).not.toContain('journey-card-v2-backdrop');
    }
    expect(zhoulia).toContain('emitZhouliaTrainerCard({ profile, avatarUrl })');
    expect(zhoulia).toContain('markTrainerCardEmitted(trainerId)');
    expect(kanto).toContain(
      '<ShareTrainerCardZhoulia profile={profile} avatarUrl={avatarUrl} onClose={onClose} />',
    );
  });

  it('as 8 classes .journey-zhoulia-card-* continuam na marcação', () => {
    for (const name of ZHOULIA_CLASSES) expect(zhoulia).toContain(`journey-zhoulia-card-${name}`);
  });

  it('a moldura: diálogo do console, fechar é o alvo do B, Escape da janela fica (UAT fora do console)', () => {
    expect(frame).toContain('className={`journey-card-v2-backdrop cs-card-frame');
    expect(frame).toContain('data-console-dialog=""');
    expect(frame).toContain('aria-modal="true"');
    expect(frame).toMatch(/<button[^>]*data-console-back=""[^>]*>/s);
    expect(frame).toMatch(/<button[^>]*data-cursor=""[^>]*>/s);
    expect(frame).toContain('aria-label="Fechar Trainer Card"');
    expect(frame).toContain('useConsoleDialog(');
    expect(frame).toContain("window.addEventListener('keydown'");
    expect(frame).toContain("'console-screen'");
  });

  it('as ações do Zhoulia são botões do console', () => {
    for (const name of ['download', 'dismiss']) {
      expect(zhoulia).toMatch(
        new RegExp(`className="journey-zhoulia-card-${name}"[^>]*data-cursor=""`, 's'),
      );
    }
  });

  it('guarda de 180 ms (dialogGuard): o toque que abriu o cartão não fecha nem baixa', () => {
    // o fechar da moldura pergunta ao accepts() do useConsoleDialog antes de fechar
    expect(frame).toContain('const { accepts } = useConsoleDialog(');
    expect(frame).toMatch(
      /const onCloseClick = \(\) => \{\s*if \(!accepts\(\)\) return;\s*requestClose\(\);/,
    );
    expect(frame).toContain('onClick={onCloseClick}');
    // os botões do cartão passam pelo mesmo accepts() (contexto da moldura)
    expect(frame).toMatch(/onClick=\{\(\) => \{\s*if \(accepts\(\)\) onPress\(\);/);
    expect(frame).toContain('<FrameContext.Provider value={{ accepts, requestClose }}>');
    // o B (data-console-back) fecha sempre, sem a guarda (E10); o × não é mais o alvo do B
    expect(frame).toMatch(/data-console-back=""\s+onClick=\{requestClose\}/);
    for (const name of ['download', 'dismiss']) {
      expect(zhoulia).toMatch(
        new RegExp(`<CardFrameButton[^>]*className="journey-zhoulia-card-${name}"`, 's'),
      );
    }
    expect(zhoulia).toMatch(/<CardFrameButton[^>]*ref=\{retryRef\}/s);
    expect(zhoulia).not.toMatch(/<button[\s>]/);
  });

  it('Tab preso só entre os itens à vista (o × escondido em tela baixa não prende nem deixa escapar)', () => {
    expect(frame).toContain('el.getClientRects().length > 0');
    expect(frame).toContain('const items = visibleCursorItems(event.currentTarget);');
    expect(frame).toContain('trapTab({ count: items.length, index, shift: event.shiftKey })');
    expect(frame).toContain('onKeyDown={onKeyDown}');
  });

  it('a Jornada: dicas do cartão aberto e o cursor volta ao botão do cartão', () => {
    expect(page).toContain("consoleHints(['A', 'baixar'], ['B', 'fechar'])");
    // no × só "B fechar" (R5: "A fechar · B fechar" repetia a mesma coisa)
    expect(page).toContain("close: consoleHints(['B', 'fechar'])");
    expect(page).not.toContain("consoleHints(['A', 'fechar'], ['B', 'fechar'])");
    expect(page).toContain("consoleHints(['A', 'tentar de novo'], ['B', 'fechar'])");
    // a dica do A segue o cursor dentro do cartão (G5)
    expect(page).toContain('CARD_HINTS[cardCursor]');
    // o cartão cresce do botão e encolhe de volta (G5)
    expect(page).toContain("subview: 'card'");
    // o perfil do cartão é fixado ao abrir: redesenhar a Jornada (dicas, cursor) não emite o Zhoulia de novo
    expect(page).toContain('setShareProfile(profile);');
    expect(page).toContain('profile={shareProfile}');
    expect(page).toContain("classList.contains('journey-zhoulia-card-download')");
    expect(page).toMatch(/closeShareCard[\s\S]*itemByKey\(sectionRef\.current, 'card'\)/);
  });

  it('CSS da arte sem moldura: sem fundo, desfoque, diálogo nem fechar', () => {
    expect(artCss).toBeDefined();
    expect(artCss).toContain('.journey-card-v2 {');
    expect(artCss).toContain('.journey-zhoulia-card-png {');
    for (const css of [artCss ?? '']) {
      expect(css).not.toContain('backdrop-filter');
      expect(css).not.toContain('.journey-card-v2-backdrop');
      expect(css).not.toContain('.hub-menu-trigger');
      expect(css).not.toMatch(/\.journey-card-v2-(dialog|close)\b/);
      expect(css).not.toMatch(
        /\.journey-zhoulia-card-(dialog|close|actions|download|dismiss|status)\b/,
      );
    }
  });

  it('a moldura cobre a tela do console e, fora dela, a janela; sem hex nem desfoque', () => {
    expect(frameCss).toContain('#console-screen');
    expect(frameCss).toContain('position: fixed');
    expect(frameCss).toContain('position: absolute');
    expect(frameCss).toContain('var(--paper)');
    expect(frameCss).not.toContain('backdrop-filter');
    expect(frameCss.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
  });
});

describe('Trainer Card — rodada 2 do portão (R5)', () => {
  it('a legenda sem o ▶ vermelho; o × e o que fica ao lado do cartão a 12px além da sombra', () => {
    expect(frameCss).not.toMatch(/\.cs-card-frame-plate::before/);
    expect(frameCss).toContain('--frame-gap-card: calc(var(--frame-gap) + 6px);');
    // deitado (2) + o arranjo do pc (2) + ações e ficha lado a lado na moldura em pé de 560px ou mais (1, r5 E1)
    expect(frameCss.match(/column-gap: var\(--frame-gap-card\);/g) ?? []).toHaveLength(5);
  });

  it('a ficha em texto: item de leitura do cursor, num grupo de uma coluna; à direita do cartão no computador', () => {
    expect(frame).toMatch(
      /<dl\s+className="cs-card-frame-facts"[^>]*data-cursor=""[^>]*data-card-facts=""/s,
    );
    expect(frame.match(/className="cs-card-frame-group" data-cursor-cols="1"/g) ?? []).toHaveLength(
      2,
    );
    expect(frameCss).toMatch(/\.cs-card-frame-group \{\s*display: contents;/);
    expect(flatCss).toContain(
      '@container card-frame ((min-aspect-ratio: 8 / 5) or ((min-width: 560px) and (min-aspect-ratio: 1 / 1))) and (min-height: 340px)',
    );
    expect(frameCss).toMatch(/"card facts facts"/);
    expect(frameCss).toMatch(/"stage facts facts"/);
  });

  it('o ▼ das dicas fala da moldura (a ficha que passa da dobra é alcançada rolando)', () => {
    expect(page).toContain('more: showShareCard ? cardMore : moreBelow && editDialog === null,');
    expect(page).toContain(
      "facts: consoleHints(['▲', 'cartão', 'touch'], ['▲', 'cartão', 'desk'], ['B', 'fechar'])",
    );
  });
});

/** Os blocos `@container … { … }` do CSS da moldura, com o texto da condição e o corpo (chaves balanceadas). */
function containerBlocks(css: string): { query: string; body: string }[] {
  const out: { query: string; body: string }[] = [];
  const re = /@container([^{]*)\{/g;
  for (let m = re.exec(css); m; m = re.exec(css)) {
    let depth = 1;
    let i = re.lastIndex;
    while (i < css.length && depth > 0) {
      if (css[i] === '{') depth += 1;
      else if (css[i] === '}') depth -= 1;
      i += 1;
    }
    out.push({ query: (m[1] ?? '').trim(), body: css.slice(re.lastIndex, i - 1) });
  }
  return out;
}

describe('Trainer Card — rodada 3 do portão', () => {
  it('F1: a plaquinha LICENÇA OFICIAL só existe junto da ficha em texto (nunca presa no cartão)', () => {
    // fora das molduras com ficha ela não aparece
    expect(frameCss).toMatch(/\n\.cs-card-frame-tag \{[^}]*display: none;/);
    // nunca mais na área do cartão/PNG (no deitado cobria o cabeçalho do Zhoulia)
    expect(frameCss).not.toMatch(/cs-card-frame-tag \{\s*grid-area: (card|stage);/);
    // todo bloco que mostra a plaquinha também mostra a ficha
    const showing = containerBlocks(frameCss).filter((b) =>
      /cs-card-frame-tag[^{]*\{[^}]*display: block;/.test(b.body),
    );
    expect(showing.length).toBeGreaterThanOrEqual(2);
    for (const block of showing)
      expect(block.body).toMatch(/\.cs-card-frame-facts \{[^}]*display: block;/);
  });
});

describe('Trainer Card — rodada 3 do portão (F9, F10, F12)', () => {
  it('F10: na ficha rolada o celular também mostra "▲ cartão · B fechar"', () => {
    expect(page).toContain(
      "facts: consoleHints(['▲', 'cartão', 'touch'], ['▲', 'cartão', 'desk'], ['B', 'fechar'])",
    );
  });

  it('F13 → portão final a11y 2 (WCAG 2.5.3): o nome de BAIXAR segue o texto à vista', () => {
    expect(zhoulia).toMatch(
      /className="journey-zhoulia-card-download"[^>]*aria-label=\{saved \? 'PNG salvo, baixar de novo' : 'Baixar PNG'\}/s,
    );
    expect(zhoulia).toContain("{saved ? '▶ PNG SALVO' : 'BAIXAR PNG'}");
  });

  it('F12: Tab da moldura não para na ficha (o ▼ do cursor continua levando até ela)', () => {
    expect(frame).toContain("'[data-cursor]:not([data-card-facts])'");
  });
});

describe('Trainer Card — status do Zhoulia (X3)', () => {
  it('"PNG salvo." dura 2 s e o status volta a "Trainer Card emitido."', () => {
    expect(zhoulia).toContain('const timer = window.setTimeout(() => setSaved(0), 2000);');
    expect(zhoulia).toMatch(
      /const status = result\s*\?\s*saved\s*\?\s*'PNG salvo\.'\s*:\s*'Trainer Card emitido\.'/,
    );
  });
});

describe('Trainer Card — rodada 4 do portão (D10)', () => {
  it('D10: Tab a partir da ficha segue a ordem do documento (não vai à ponta da lista)', () => {
    expect(frame).toContain('tabFromOutside({');
    expect(frame).toContain('Node.DOCUMENT_POSITION_FOLLOWING');
    // a11y r5 (E11): um item que contém o foco não conta como "antes" dele
    expect(frame).toContain('!item.contains(active) &&');
  });
});

describe('Trainer Card — rodada 5 do portão (E1: sem empurrão)', () => {
  it('o empurrão, a compactação e o aviso ▼ FICHA não existem mais (nem voltam)', () => {
    for (const gone of [
      'facts-push',
      'data-facts-next',
      'data-facts-hint',
      'data-facts-compact',
      '--facts-stack',
      'cs-card-frame-more',
      'keepFactsPlacement',
      'factsPlacement',
      'factsCompactWorth',
    ]) {
      expect(frame).not.toContain(gone);
      expect(frameCss).not.toContain(gone);
    }
    expect(frameCss).not.toMatch(/min-height: calc\(100cqh/);
  });

  it('celular em pé: a ficha logo depois do cartão e das ações (só a etiqueta e a grade entre eles)', () => {
    expect(frameCss).toMatch(/\.cs-card-frame-facts \{[^}]*margin: 24px 0 0;/);
    expect(frameCss).toContain(
      '@container card-frame (max-width: 559.98px) and ((max-aspect-ratio: 1 / 1) or (max-width: 440px))',
    );
  });

  it('o arranjo do pc (ficha ao lado) só na moldura deitada ou quadrada; em pé ≥ 560 a ficha e as ações embaixo, lado a lado', () => {
    expect(flatCss).toContain(
      '@container card-frame ((min-aspect-ratio: 8 / 5) or ((min-width: 560px) and (min-aspect-ratio: 1 / 1))) and (min-height: 340px)',
    );
    expect(flatCss).toContain(
      '@container card-frame ((min-aspect-ratio: 3 / 2) or ((min-width: 560px) and (min-aspect-ratio: 1 / 1))) and (min-height: 340px)',
    );
    expect(flatCss).not.toMatch(
      /\(\(min-aspect-ratio: (8 \/ 5|3 \/ 2)\) or \(min-width: 560px\)\)/,
    );
    const wide = containerBlocks(frameCss).filter(
      (b) => b.query === 'card-frame (min-width: 560px) and (not (min-aspect-ratio: 1 / 1))',
    );
    expect(wide.map((b) => b.body).join(' ')).toMatch(/"actions facts"/);
  });

  it('o que entra acima da vista (as ações do Zhoulia) não faz a moldura saltar: a âncora segura a rolagem', () => {
    expect(frame).toContain('anchoredScrollTop({');
    expect(frame).toContain('frameAnchor(');
    expect(frameCss).toMatch(/\.cs-card-frame \{[^}]*overflow-anchor: none;/);
  });
});

describe('Trainer Card — rodada 5 do portão (E6: deitado)', () => {
  it('a legenda TRAINER CARD ao lado do cartão numa linha só (a coluna do Kanto tem a largura dela)', () => {
    expect(frameCss).toContain('--frame-legend: 116px;');
    expect(frameCss).not.toContain('width: min-content;');
    expect(frameCss).toMatch(
      /\.cs-card-frame dialog > \.cs-card-frame-plate \{\s*align-self: start;\s*justify-self: start;\s*font-size: 9px;\s*white-space: nowrap;/,
    );
  });
});

describe('Trainer Card — code-r4', () => {
  it('M3: o ResizeObserver vê a ficha (o grupo dela é display: contents)', () => {
    expect(frame).toContain("const factsEl = dialog.querySelector('.cs-card-frame-facts');");
    expect(frame).toContain('if (factsEl) observer?.observe(factsEl, BORDER_BOX);');
  });
});

describe('Trainer Card — portão final a11y 1: Zhoulia emitido na tela baixa', () => {
  // há outro @container com a mesma condição antes: este é o que vem depois do comentário da ficha
  const low = flatCss.slice(flatCss.indexOf('a ficha em texto fica só para o leitor de tela'));
  const tail = low.slice(
    low.indexOf('@container card-frame (max-height: 320px) and (max-aspect-ratio: 3 / 2)'),
  );
  const block = tail.slice(0, tail.indexOf('} }') + 3);

  it('a ficha em texto fica só para o leitor de tela (padrão .pdx-long), não display: none', () => {
    expect(block).toMatch(
      /\.journey-zhoulia-card-dialog:has\(\.journey-zhoulia-card-actions\) \.cs-card-frame-facts[^{]*\{[^}]*position: absolute;[^}]*width: 1px;[^}]*height: 1px;[^}]*overflow: hidden;[^}]*clip-path: inset\(50%\);/,
    );
    // (a emissão interrompida entrou na mesma regra no polimento final; a ficha nunca vai para o display: none)
    expect(block).not.toMatch(/\.cs-card-frame-facts[^{]*\{ display: none;/);
  });

  it('só a plaquinha continua em display: none', () => {
    expect(block).toMatch(/> \.cs-card-frame-tag \{ display: none; \}/);
  });

  it('o cursor não para num item só-para-leitor (1×1 px)', () => {
    expect(inputSource).toContain('const readerOnly = (el: HTMLElement)');
    expect(inputSource).toMatch(/!readerOnly\(el\)/);
    // polimento final (a11y r2): a medida é a do layout (offsetWidth/offsetHeight), que um scale() no meio da
    // animação de crescer/encolher não muda — um item em scale(0) continua sendo parada do cursor
    expect(inputSource).toContain('el.offsetWidth <= 1 && el.offsetHeight <= 1');
    expect(inputSource).not.toMatch(/const readerOnly[^;]*getBoundingClientRect/);
  });
});

describe('Trainer Card — portão final F17: emissão interrompida a 320', () => {
  it('sem PNG, a caixa toma a largura da tela e a altura do que diz; o × só sai da vista', () => {
    const low = flatCss.slice(flatCss.indexOf('emissão interrompida (portão final, F17)'));
    expect(low).toMatch(
      /^[^@]*\.journey-zhoulia-card-dialog:has\(\.journey-zhoulia-card-status\.is-error\) \{ --card-w: 100cqw; grid-template-columns: 100cqw; grid-template-areas: "stage"; \}/,
    );
    expect(low).toMatch(/^[^@]*:has\(\.journey-zhoulia-card-status\.is-error\) \.journey-zhoulia-card-close \{ display: none; \}/);
    expect(low).toMatch(/^[^@]*:has\(\.journey-zhoulia-card-status\.is-error\) \.journey-zhoulia-card-stage \{ aspect-ratio: auto; \}/);
  });

  it('a caixa do jogo centra com segurança (nunca corta o título em cima)', () => {
    expect(frameCss).toMatch(/\.cs-card-frame \.journey-zhoulia-card-status \{[^}]*align-content: safe center;/);
  });
});

// Polimento final (movimento r2, cel320-e4-24b): a 320 a emissão interrompida mostrava um ▼ falso — a ficha em texto
// e a plaquinha caíam numa coluna fora da vista (a área "facts" não existe na grade de uma área só) e a moldura rolava
// ~240px de nada. Como no pronto, a ficha fica só para o leitor de tela e a plaquinha sai: nada a rolar, sem ▼.
describe('Trainer Card — polimento final: emissão interrompida a 320 sem ▼ falso', () => {
  const low = flatCss.slice(flatCss.indexOf('Zhoulia emitido na tela baixa em pé'));
  const tail = low.slice(low.indexOf('@container'));
  const block = tail.slice(0, tail.indexOf('} }') + 3);

  it('a ficha em texto fica só para o leitor de tela também na emissão interrompida', () => {
    expect(block).toMatch(
      /\.journey-zhoulia-card-dialog:has\(\.journey-zhoulia-card-actions\) \.cs-card-frame-facts, \.cs-card-frame \.journey-zhoulia-card-dialog:has\(\.journey-zhoulia-card-status\.is-error\) \.cs-card-frame-facts \{ position: absolute;/,
    );
  });

  it('a plaquinha LICENÇA OFICIAL sai também na emissão interrompida', () => {
    expect(block).toMatch(
      /:has\(\.journey-zhoulia-card-actions\) > \.cs-card-frame-tag, \.cs-card-frame \.journey-zhoulia-card-dialog:has\(\.journey-zhoulia-card-status\.is-error\) > \.cs-card-frame-tag \{ display: none; \}/,
    );
  });

  it('sem a sobra da moldura embaixo: a caixa do erro devolve o respiro de baixo (rolagem = altura, sem ▼)', () => {
    const f17 = flatCss.slice(flatCss.indexOf('emissão interrompida (portão final, F17)'));
    expect(f17).toMatch(
      /^[^@]*\.journey-zhoulia-card-dialog:has\(\.journey-zhoulia-card-status\.is-error\) \{ margin-block-end: calc\(-1 \* var\(--frame-pad\)\); \}/,
    );
  });

  it('a frase do erro equilibra as linhas ("novamente." nunca sozinha)', () => {
    expect(flatCss).toContain(
      '.cs-card-frame .journey-zhoulia-card-status.is-error > span { text-wrap: balance; }',
    );
  });
});
