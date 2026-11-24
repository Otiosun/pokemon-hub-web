import { describe, expect, it } from 'vitest';
import page from '../../../features/journey/JourneyPageV2.tsx?raw';
import kanto from '../../../features/journey/ShareTrainerCardV2.tsx?raw';
import zhoulia from '../../../features/journey/ShareTrainerCardZhoulia.tsx?raw';
import frame from './TrainerCardFrame.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(
  [
    './trainer-card-frame.css',
    '../../../features/journey/journey-trainer-card-v2.css',
    '../../../features/journey/journey-trainer-card-v2-reference-fixes.css',
    '../../../features/journey/journey-trainer-card-zhoulia.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const frameCss = cssFiles['./trainer-card-frame.css'] ?? '';
const v2Css = cssFiles['../../../features/journey/journey-trainer-card-v2.css'];
const fixesCss =
  cssFiles['../../../features/journey/journey-trainer-card-v2-reference-fixes.css'] ?? '';
const zhouliaCss = cssFiles['../../../features/journey/journey-trainer-card-zhoulia.css'] ?? '';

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

  it('CSS antigo sem moldura: sem fundo, desfoque, diálogo nem fechar', () => {
    expect(v2Css).toBeDefined();
    expect(v2Css).toContain('.journey-card-v2 {');
    for (const css of [v2Css ?? '', fixesCss, zhouliaCss]) {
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
    // deitado (2) + o arranjo do pc, que também vale para a moldura em pé de 560px ou mais (2, r4 D5)
    expect(frameCss.match(/column-gap: var\(--frame-gap-card\);/g) ?? []).toHaveLength(4);
  });

  it('a ficha em texto: item de leitura do cursor, num grupo de uma coluna; à direita do cartão no computador', () => {
    expect(frame).toMatch(
      /<dl\s+className="cs-card-frame-facts"[^>]*data-cursor=""[^>]*data-card-facts=""/s,
    );
    expect(frame.match(/className="cs-card-frame-group" data-cursor-cols="1"/g) ?? []).toHaveLength(
      2,
    );
    expect(frameCss).toMatch(/\.cs-card-frame-group \{\s*display: contents;/);
    expect(frameCss).toContain(
      '@container card-frame ((min-aspect-ratio: 8 / 5) or (min-width: 560px)) and (min-height: 340px)',
    );
    expect(frameCss).toMatch(/"card facts facts"/);
    expect(frameCss).toMatch(/"stage facts facts"/);
  });

  it('a ficha que não cabe começa na tela seguinte da moldura e o ▼ das dicas fala da moldura', () => {
    expect(frameCss).toContain('var(--facts-push, 0px)');
    expect(frameCss).toContain('min-height: calc(100cqh - 21px);');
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
  it('F9: a ficha vai à tela seguinte pela medida da moldura (sem limites 439/579) e o vazio avisa ▼ FICHA', () => {
    expect(frameCss).not.toMatch(/max-height: (439|579)px/);
    expect(frame).toContain('factsPlacement({');
    expect(frame).toContain("frame.setAttribute('data-facts-next', '')");
    expect(frame).toContain("frame.style.setProperty('--facts-push', `${push}px`)");
    expect(frame).toMatch(/new ResizeObserver\(schedule\)/);
    // a decisão só vale com a ficha embaixo do cartão (celular em pé): o CSS diz quando é assim
    expect(frameCss).toContain('--facts-stack: 1;');
    expect(frameCss).toMatch(
      /\.cs-card-frame\[data-facts-next\] \.cs-card-frame-facts \{\s*box-sizing: border-box;\s*min-height: calc\(100cqh - 21px\);/,
    );
    // o aviso esmaecido no pé do papel vazio, mudo para o leitor de tela (a ficha já é item do cursor)
    expect(frame).toContain('<span className="cs-card-frame-more" aria-hidden="true">');
    expect(frameCss).toMatch(/\.cs-card-frame\[data-facts-hint\] \.cs-card-frame-more \{/);
  });

  it('F10: na ficha rolada o celular também mostra "▲ cartão · B fechar"', () => {
    expect(page).toContain(
      "facts: consoleHints(['▲', 'cartão', 'touch'], ['▲', 'cartão', 'desk'], ['B', 'fechar'])",
    );
  });

  it('F13: BAIXAR tem nome fixo "Baixar PNG" (o "▶ PNG SALVO" é só visual; o status já anuncia)', () => {
    expect(zhoulia).toMatch(
      /className="journey-zhoulia-card-download"[^>]*aria-label="Baixar PNG"/s,
    );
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

describe('Trainer Card — rodada 4 do portão (D5, D10)', () => {
  it('D5: moldura com 560px ou mais de largura usa o arranjo do pc (ficha ao lado); a ficha embaixo só abaixo disso', () => {
    expect(frameCss).toContain(
      '@container card-frame ((min-aspect-ratio: 8 / 5) or (min-width: 560px)) and (min-height: 340px)',
    );
    expect(frameCss).toContain(
      '@container card-frame ((min-aspect-ratio: 3 / 2) or (min-width: 560px)) and (min-height: 340px)',
    );
    expect(frameCss).not.toContain(
      '@container card-frame (max-aspect-ratio: 1 / 1) or (max-width: 440px)',
    );
    expect(frameCss).toContain(
      '@container card-frame (max-width: 559.98px) and ((max-aspect-ratio: 1 / 1) or (max-width: 440px))',
    );
  });

  it('D5: falta pouco → ficha compacta (−4px de entrelinha); rolada → nada de salto', () => {
    expect(frame).toContain('factsCompactWorth({');
    expect(frame).toContain("frame.setAttribute('data-facts-compact', '')");
    expect(frame).toContain('keepFactsPlacement({');
    expect(frameCss).toMatch(
      /\.cs-card-frame\[data-facts-compact\] \.cs-card-frame-facts dt \{\s*line-height: calc\(15px \* 1\.35 - 4px\);/,
    );
    expect(frameCss).toMatch(
      /\.cs-card-frame\[data-facts-compact\] \.cs-card-frame-facts dd \{\s*line-height: calc\(17px \* 1\.35 - 4px\);/,
    );
  });

  it('D5: "▼ FICHA" com o ▼ desenhado e centrado no texto (nada de glifo de outra fonte abaixo da linha)', () => {
    expect(frame).toMatch(
      /<span className="cs-card-frame-more" aria-hidden="true">\s*<i \/>\s*FICHA\s*<\/span>/,
    );
    expect(frameCss).not.toContain('content: "▼ FICHA"');
    expect(frameCss).toMatch(/\.cs-card-frame-more \{[^}]*display: none;/);
    expect(frameCss).toMatch(
      /\.cs-card-frame\[data-facts-hint\] \.cs-card-frame-more \{[^}]*display: flex;[^}]*align-items: center;/,
    );
  });

  it('D10: Tab a partir da ficha segue a ordem do documento (não vai à ponta da lista)', () => {
    expect(frame).toContain('tabFromOutside({');
    expect(frame).toContain('Node.DOCUMENT_POSITION_FOLLOWING');
  });
});

describe('Trainer Card — code-r4', () => {
  it('M3: o ResizeObserver vê a ficha (o grupo dela é display: contents)', () => {
    expect(frame).toContain("const factsEl = dialog.querySelector('.cs-card-frame-facts');");
    expect(frame).toContain('if (factsEl) observer?.observe(factsEl);');
  });
});
