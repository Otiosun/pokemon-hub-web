import { describe, expect, it } from 'vitest';
import page from '../../../features/inventory/InventoryPage.tsx?raw';
import refreshGate from '../../refreshGate.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre os CSS de src/console).
const ownCss = import.meta.glob(['./bag-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./bag-screen.css'] ?? '';

// Quem ainda cita um CSS apagado: o src/styles/legacyCleanup.test.ts lê o src uma vez para todos (etapa 8, B12).
// Sem `eager`, o glob só lista os arquivos que existem.
const deletedFiles = import.meta.glob(['../../../features/inventory/inventory-page.css']);

describe('BOLSA: contrato da página', () => {
  it('o motor continua o mesmo: carga e recarga ao focar (um gatilho só, G19)', () => {
    expect(page).toContain('getPlayerPortalInventory');
    expect(page).toContain('useRefreshOnReturn(');
    expect(refreshGate).toContain('visibilitychange');
    expect(refreshGate).toContain("window.addEventListener('focus'");
    expect(page).toContain('export function InventoryPage()');
  });

  it('TENTAR NOVAMENTE consulta de novo sem recarregar a página (G15)', () => {
    expect(page).toContain('TENTAR NOVAMENTE');
    expect(page).toContain("onPress: () => void load('fresh')");
    expect(page).not.toContain('window.location.reload');
  });

  it('o código do item nunca vai à tela (G8)', () => {
    expect(page).not.toContain('row.slug');
    expect(page).not.toContain('CÓDIGO');
  });

  it('o item que some volta à lista com recado; recarga que falha tira o item aberto (G13)', () => {
    expect(page).toContain("'Esse item não está mais na Bolsa.'");
    // a recarga que falha zera o item no useDetailSubview (etapa 8, Task 4, B9/B10; o teste puro está lá)
    expect(page).toContain('useDetailSubview(state.status)');
  });

  it('voltar à Jornada é o alvo do B', () => {
    expect(page).toContain('href="/jornada"');
    expect(page).toContain('data-nav-mode="up"');
    expect(page).toMatch(/<a\s+href="\/jornada"[^>]*data-console-back/s);
    expect(page).toContain('VOLTAR À JORNADA');
  });

  it('uma só região do leitor de tela', () => {
    expect(page.match(/role="status"/g) ?? []).toHaveLength(1);
  });

  it('sai o cabeçalho de site e o CSS antigo', () => {
    expect(page).not.toContain('HubModuleHeader');
    expect(page).not.toContain('inventory-page.css');
    expect(Object.keys(deletedFiles)).toEqual([]);
  });

  it('peças do console: faixa, estado, detalhe e a sub-tela que cresce e volta', () => {
    expect(page).toContain('kind="bag"');
    expect(page).toContain('<ScreenState');
    expect(page).toContain('<DetailCard');
    expect(page).toContain("subview: 'item'");
    expect(page).toContain("screenTransition.request({ kind: 'grow'");
    expect(page).toContain("screenTransition.request({ kind: 'shrink' }");
    expect(page).toContain('shrinkTo(');
    expect(page).toContain("green: 'BOLSA'");
    expect(page).toContain('data-cursor-cols="1"');
    expect(page).toContain('Itens e quantidades sincronizados com o estado oficial do RPG.');
    expect(page).toContain('<h1 className="cs-sr">BOLSA</h1>');
  });

  it('nome longo sem espaço não estoura', () => {
    expect(css).toMatch(/\.bag-row-name\s*\{[^}]*overflow-wrap:\s*anywhere/);
  });

  it('duas colunas só a partir de 720px de contêiner', () => {
    expect(css).toMatch(
      /@container bag \(min-width: 720px\)\s*\{[^@]*\.bag-list\s*\{[^}]*repeat\(2/,
    );
  });
});

const sharedCss =
  (
    import.meta.glob(['../stage4-shared.css'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
  )['../stage4-shared.css'] ?? '';

describe('ficha do item — rodada 2 do portão (R7)', () => {
  it('a categoria com a mesma regra do benefício (DotGothic, sem a placa MAIÚSCULA)', () => {
    expect(page).toContain("category={openRow.category ?? 'Item'}");
    expect(page).not.toContain('openRow.category.toUpperCase()');
  });

  it('portão final, arte 8: no computador o saquinho a 12× (o dobro, escala inteira), em pé na sombra do chão', () => {
    // o pé desenhado fica onde estava: bottom − (escala − 1) × 13px (metade da altura de 26px) = 22% + 6px
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.bag-detail \.dt-art > \.bag-sack \{[^}]*bottom: calc\(22% \+ 71px\);[^}]*scale: 6;/,
    );
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.bag-detail \.dt-art:has\(> \.bag-sack\)::after \{\s*width: 208px;\s*height: 24px;/,
    );
    expect(css).not.toContain('max-height: 150px;');
    expect(css).not.toMatch(/scale: 5;/);
  });

  it('no computador os dados e o Rotom ficam juntos, centrados na altura do palco (Benefícios)', () => {
    expect(sharedCss).toContain('grid-template-rows: 1fr auto auto auto auto auto 1fr;');
    expect(sharedCss).toMatch(
      /"art \."\s*"art cat"\s*"art name"\s*"art pill"\s*"art facts"\s*"art talk"\s*"art \."/,
    );
  });

  it('portão final, arte 8: na Bolsa do computador o texto fica pelo topo do palco (no CSS comum)', () => {
    expect(sharedCss).toMatch(
      /#console-screen:not\(\[data-short\]\) \.cs-detail\.bag-detail \.dt \{\s*grid-template-rows: auto auto auto auto auto 1fr;\s*grid-template-areas:\s*"art cat"\s*"art name"\s*"art pill"\s*"art facts"\s*"art talk"\s*"art \.";/,
    );
  });
});

describe('ficha do item — etapa 8, Task 4 (B30: troca o r5 E6)', () => {
  it('no computador o cartão do item genérico vai até a barra de dicas, com o palco inteiro (sem papel pautado em cima e embaixo, sem branco em volta de um palco pequeno)', () => {
    expect(css).not.toMatch(/\.cs-detail:has\(\.dt-art\.is-generic\) \{\s*flex: 0 0 auto;/);
    // o palco compacto da arte genérica só vale com pílula (o ovo); o layout mora no CSS comum (ruling da etapa 4)
    expect(sharedCss).toMatch(
      /\.cs-detail \.dt:has\(> \.dt-pill\):has\(> \.dt-art\.is-generic\) \{\s*grid-template-areas:\s*"\. \."\s*"art cat"/,
    );
  });
});
