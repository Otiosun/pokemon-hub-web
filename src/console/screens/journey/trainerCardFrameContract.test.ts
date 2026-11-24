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
    expect(frameCss.match(/column-gap: var\(--frame-gap-card\);/g) ?? []).toHaveLength(2);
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
      '@container card-frame (min-aspect-ratio: 8 / 5) and (min-height: 340px)',
    );
    expect(frameCss).toMatch(/"card facts facts"/);
    expect(frameCss).toMatch(/"stage facts facts"/);
  });

  it('a ficha que não cabe começa na tela seguinte da moldura e o ▼ das dicas fala da moldura', () => {
    expect(frameCss).toContain('var(--facts-push, 0px)');
    expect(frameCss).toContain('min-height: calc(100cqh - 21px);');
    expect(page).toContain('more: showShareCard ? cardMore : moreBelow && editDialog === null,');
    expect(page).toContain("facts: consoleHints(['▲', 'cartão'], ['B', 'fechar'])");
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
