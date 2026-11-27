import { describe, expect, it } from 'vitest';
import benefitsPage from '../../features/benefits/BenefitsPage.tsx?raw';
import bagPage from '../../features/inventory/InventoryPage.tsx?raw';
import journeyPage from '../../features/journey/JourneyPageV2.tsx?raw';
import textEntry from '../TextEntry.tsx?raw';
import detailCard from './DetailCard.tsx?raw';
import journeyEdit from './journey/JourneyEdit.tsx?raw';
import restFitSource from './journey/restFit.ts?raw';
import cardFrame from './journey/TrainerCardFrame.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const raw = import.meta.glob(
  [
    './collection/owned-parts.css',
    './journey/trainer-card-frame.css',
    './journey/journey-screen.css',
    './bag/bagContract.test.ts',
    './benefits/benefitsContract.test.ts',
    './journey/journeyContract.test.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const parts = raw['./collection/owned-parts.css'] ?? '';
const frameCss = raw['./journey/trainer-card-frame.css'] ?? '';
const journeyCss = raw['./journey/journey-screen.css'] ?? '';
const flatFrameCss = frameCss.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+/g, ' ');

describe('etapa 8, Task 4 — menores da Bolsa e dos Benefícios', () => {
  it('B3: a faixa tem a altura fixa sem o min-height igual ao lado', () => {
    const block = parts.match(/\n\.cs-strip \{[^}]*\}/)?.[0] ?? '';
    expect(block).toContain('height: var(--strip-h);');
    expect(block).not.toContain('min-height: var(--strip-h);');
  });

  it('B7: sair da Bolsa (ou dos Benefícios) zera a entrada: voltando, o cursor recomeça na primeira linha', () => {
    expect(bagPage).toMatch(/if \(!onBagRoute\) \{\s*enteredRef\.current = false;\s*return;\s*\}/);
    expect(benefitsPage).toMatch(
      /if \(!onBenefitsRoute\) \{\s*enteredRef\.current = false;\s*return;\s*\}/,
    );
  });

  it('B9/B10: a sub-tela do detalhe vem de useDetailSubview, nas duas telas', () => {
    for (const page of [bagPage, benefitsPage]) {
      expect(page).toContain("from '../../console/screens/useDetailSubview'");
      expect(page).toContain('useDetailSubview(state.status)');
      expect(page).not.toMatch(/const \[open(Id|Key), setOpen(Id|Key)\] = useState/);
      expect(page).not.toMatch(/state\.status === 'unauthenticated' \|\| state\.status === 'unavailable'\)\s*set/);
    }
  });

  it('B11: o comentário da troca lista/item da Bolsa não quebra no meio da frase', () => {
    expect(bagPage).not.toMatch(/a volta\n\s*\/\/ devolve/);
  });

  it('B12: os contratos da etapa 4 não leem todo o src para uma checagem (legacyCleanup cuida dos apagados)', () => {
    for (const path of [
      './bag/bagContract.test.ts',
      './benefits/benefitsContract.test.ts',
      './journey/journeyContract.test.ts',
    ]) {
      expect(raw[path], path).not.toContain("'../../../**/*.{ts,tsx}'");
    }
  });

  it('B13: o DetailCard não chama de gameFont a escolha da letra da categoria', () => {
    expect(detailCard).not.toContain('gameFont');
  });
});

describe('etapa 8, Task 4 — menores da Jornada', () => {
  it('B16: a memória do item da Jornada é lida uma vez e limpa', () => {
    expect(journeyPage).toMatch(
      /const key = readScreenItem\(ITEM_MEMORY\);\s*(\/\/[^\n]*\s*)?rememberScreenItem\(ITEM_MEMORY, null\);/,
    );
  });

  it('B18: o título padrão da prévia vem do journeyProfilePreview (importado, não copiado)', () => {
    expect(journeyPage).not.toContain('`Treinador · Nv. ${');
    expect(journeyPage).toMatch(/createJourneyProfileView\([^)]*title: null/s);
  });

  it('B20: o campo que perde o foco troca a dica (o B só sai do campo com ele em foco)', () => {
    expect(textEntry).toContain("onFocusPart?(part: 'field' | 'buttons' | 'away'): void;");
    expect(textEntry).toContain("onBlur: () => onFocusPart?.('away'),");
    expect(journeyEdit).toContain("onFocusPart={(part) => setOnButtons(part !== 'field')}");
  });

  it('B23: a dica do cartão segue o item com o cursor (não há shareCardReady preso durante a reemissão)', () => {
    expect(journeyPage).not.toContain('shareCardReady');
    expect(journeyPage).toContain("setCardCursor('download')");
  });

  it('B24: fechar o cartão não refaz a volta do cursor (o useConsoleDialog já o devolve a quem abriu)', () => {
    const close = journeyPage.match(/const closeShareCard = \(\) => \{[\s\S]*?\n {2}\};/)?.[0] ?? '';
    expect(close).toContain('shrinkTo(');
    expect(close).not.toContain('focusCursor(');
  });

  it('B32: o useRestFit observa os itens que entram depois (MutationObserver childList)', () => {
    expect(restFitSource).toContain('new MutationObserver(');
    expect(restFitSource).toMatch(/observe\(box, \{ childList: true \}\)/);
  });

  it('B35: a âncora da moldura é escolhida num quadro só por rolagem (rAF)', () => {
    expect(cardFrame).toContain("frame.addEventListener('scroll', schedulePick, { passive: true });");
    expect(cardFrame).toMatch(/requestAnimationFrame\(/);
    expect(cardFrame).toContain('cancelAnimationFrame(');
  });

  it('B36: o erro curto da IDADE não é lido duas vezes (aria-hidden; a descrição continua)', () => {
    expect(journeyEdit).toMatch(
      /<small className="journey-edit-error" id=\{AGE_HINT_ID\} aria-hidden="true">/,
    );
  });

  it('B37: o cursor vai ao cartão IDADE depois de o data-lcd ter o erro (no efeito do piscar)', () => {
    const show = journeyEdit.match(/const showAgeError = \(\) => \{[\s\S]*?\n {2}\};/)?.[0] ?? '';
    expect(show).not.toContain('focusCursor(');
    expect(journeyEdit).toMatch(
      /if \(!ageBlink \|\| !row\) return;[\s\S]{0,200}focusCursor\(screen, row\)/,
    );
  });

  it('B38: em pé ≥ 560 o arranjo pega toda moldura sem o do pc (nada entre 0,999 e 1)', () => {
    expect(flatFrameCss).toContain(
      '@container card-frame (min-width: 560px) and (not (min-aspect-ratio: 1 / 1))',
    );
    expect(frameCss).not.toContain('999 / 1000');
  });
});

describe('etapa 8, Task 4 — polimento da arte r6 e da interação r6', () => {
  it('B27: Kanto deitado — o fechar e a legenda descem para o pé da coluna (sem ~330px vazios embaixo deles)', () => {
    const block = flatFrameCss.match(
      /@container card-frame \(min-aspect-ratio: 8 \/ 5\) \{ \.cs-card-frame \.journey-card-v2-dialog \{[^}]*\}/,
    )?.[0];
    expect(block).toBeDefined();
    expect(block).toContain('grid-template-rows: minmax(0, 1fr) auto auto;');
    expect(block).toContain('grid-template-areas: "card ." "card close" "card plate";');
  });

  it('B28: celular baixo (moldura < 240px): a etiqueta LICENÇA OFICIAL fica inteira abaixo da dobra, sem lasca', () => {
    expect(flatFrameCss).toContain(
      '@container card-frame (max-width: 559.98px) and (max-height: 239.98px)',
    );
    expect(flatFrameCss).toMatch(
      /\.cs-card-frame \.journey-card-v2-dialog > \.cs-card-frame-tag \{ margin-top: 9px; \}/,
    );
    expect(flatFrameCss).toMatch(
      /\.cs-card-frame \.journey-card-v2-dialog \.cs-card-frame-facts \{ margin-top: 30px; \}/,
    );
  });

  it('B29: batalha no celular baixo — o balão do Rotom compacto (o VS entra inteiro a 360)', () => {
    expect(journeyCss).toMatch(
      /@container journey \(max-width: 439px\) \{\s*#console-screen\[data-short\] \.journey-battle-talk \.cs-rotom \{\s*min-height: 0;\s*padding: 12px 10px 8px;\s*font-size: 15px;\s*line-height: 1\.3;/,
    );
  });

  it('B33: no celular "Perfil salvo." tem a altura da faixa de contadores (presa ou solta, a mesma)', () => {
    expect(journeyCss).toMatch(
      /@container journey \(max-width: 439px\) \{\s*\.cs-strip\.journey-strip\.is-grow\.has-message:has\(\.journey-check\) \.strip-msg \{\s*padding-block: 0;/,
    );
  });
});
