import { describe, expect, it } from 'vitest';
import viteConfig from '../../../../vite.config.ts?raw';
import page from '../../../features/benefits/BenefitsPage.tsx?raw';
import inventoryPage from '../../../features/inventory/InventoryPage.tsx?raw';
import rotomDialog from '../../RotomDialog.tsx?raw';
import detailCard from '../DetailCard.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(['./benefits-screen.css', '../stage4-shared.css', '../bag/bag-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['./benefits-screen.css'] ?? '';
const shared = cssFiles['../stage4-shared.css'] ?? '';
const bagCss = cssFiles['../bag/bag-screen.css'] ?? '';

// Todos os .ts/.tsx de src como texto: ninguém importa o CSS apagado dos Benefícios.
const sources = import.meta.glob(['../../../**/*.{ts,tsx}', '!../../../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Sem `eager`, o glob só lista os arquivos que existem.
const deletedFiles = import.meta.glob(['../../../features/benefits/benefits-page.css']);

describe('BENEFÍCIOS: contrato da página', () => {
  it('o motor continua o mesmo: consulta, relógio de 15 s e recarga ao focar', () => {
    expect(page).toContain('getOwnBenefits');
    expect(page).toContain('15_000');
    expect(page).toContain('visibilitychange');
    expect(page).toContain("window.addEventListener('focus'");
    expect(page).toContain('window.location.reload');
    expect(page).toContain('export function BenefitsPage()');
  });

  it('voltar à Jornada é o alvo do B', () => {
    expect(page).toContain('href="/jornada"');
    expect(page).toContain('data-nav-mode="up"');
    expect(page).toMatch(/<a\s+href="\/jornada"[^>]*data-console-back/s);
  });

  it('uma só região do leitor de tela, com o anúncio (não o relógio)', () => {
    expect(page.match(/role="status"/g) ?? []).toHaveLength(1);
    expect(page).toContain('benefitsAnnouncement(');
  });

  it('sai o cabeçalho de site, o CSS antigo e os ícones remotos', () => {
    expect(page).not.toContain('raw.githubusercontent');
    expect(page).not.toContain('HubModuleHeader');
    expect(page).not.toContain('benefits-page.css');
    expect(Object.keys(deletedFiles)).toEqual([]);
    for (const [path, source] of Object.entries(sources)) {
      expect(source, path).not.toContain('benefits-page.css');
    }
  });

  it('peças do console: faixa, estado, detalhe e a sub-tela que cresce e volta', () => {
    expect(page).toContain('kind="benefits"');
    expect(page).toContain('<StripCount label="ATIVOS"');
    expect(page).toContain('<StripCount label="REGISTRADOS"');
    expect(page).toContain('<ScreenState');
    expect(page).toContain('<DetailCard');
    expect(page).toContain("subview: 'benefit'");
    expect(page).toContain("screenTransition.request({ kind: 'grow'");
    expect(page).toContain("screenTransition.request({ kind: 'shrink' }");
    expect(page).toContain('shrinkTo(');
    expect(page).toContain("green: 'BENEF'");
    expect(page).toContain("title: 'BENEFÍCIOS'");
    expect(page).toContain('<h1 className="cs-sr">Meus Benefícios</h1>');
    expect(page).toContain('TENTAR NOVAMENTE');
    expect(page).toContain(
      'O status de cada vantagem é confirmado pela API do jogo. Benefícios expirados ou revogados permanecem visíveis.',
    );
  });

  it('nome longo não estoura; a nota em DotGothic 15', () => {
    expect(css).toMatch(/\.benefit-row-name\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/\.benefits-note\s*\{[^}]*15px[^}]*var\(--font-game\)/);
  });
});

describe('detalhe compartilhado (Bolsa e Benefícios)', () => {
  it('o cartão deitado mora no CSS comum, não na Bolsa', () => {
    expect(shared).toMatch(/@container \(min-width: 440px\)\s*\{[^@]*\.cs-detail \.dt\s*\{[^}]*grid-template-areas/);
    expect(bagCss).not.toContain('grid-template-areas');
    expect(inventoryPage).toContain('cs-detail');
    expect(page).toContain('cs-detail');
  });

  it('o LCD nomeia o item ou benefício aberto (o Rotom leva o título)', () => {
    expect(rotomDialog).toContain('data-lcd-title={lcd?.title}');
    expect(detailCard).toMatch(/<RotomDialog[^>]*lcd=\{lcd\}/);
    expect(inventoryPage).toMatch(/<DetailCard[^>]*lcd=\{/s);
    expect(page).toMatch(/<DetailCard[^>]*lcd=\{/s);
  });

  it('categoria com minúsculas ("Vantagem permanente") sai em DotGothic, como a com acento', () => {
    expect(detailCard).toContain('category !== category.toUpperCase()');
  });

  it('no celular baixo, o alvo do cursor no detalhe entra na vista', () => {
    expect(detailCard).toContain('export function revealDetailCursor');
    expect(inventoryPage).toContain('revealDetailCursor(');
    expect(page).toContain('revealDetailCursor(');
  });
});

describe('servidor falso só no desenvolvimento', () => {
  it('o proxy só existe com MOCK_PORTAL=1 em serve, sem ler .env', () => {
    expect(viteConfig).toContain('MOCK_PORTAL');
    expect(viteConfig).toContain("command === 'serve'");
    expect(viteConfig).toContain('/api/hub/player/benefits');
    expect(viteConfig).not.toContain('loadEnv');
  });
});
