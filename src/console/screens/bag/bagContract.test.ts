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

// Todos os .ts/.tsx de src como texto: ninguém importa o CSS apagado do Inventário.
const sources = import.meta.glob(['../../../**/*.{ts,tsx}', '!../../../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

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
    expect(page).toContain("state.status === 'unauthenticated' || state.status === 'unavailable'");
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
    for (const [path, source] of Object.entries(sources)) {
      expect(source, path).not.toContain('inventory-page.css');
    }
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

  it('r4 D8: no computador o saquinho a 6× num palco de no máximo 150px, em pé na sombra do chão', () => {
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.bag-detail \.dt-art > \.bag-sack \{[^}]*bottom: calc\(22% \+ 32px\);[^}]*scale: 3;/,
    );
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.bag-detail \.dt-art\.is-generic \{\s*max-height: 150px;\s*align-self: center;/,
    );
    expect(css).not.toMatch(/scale: 5;/);
  });

  it('no computador os dados e o Rotom ficam juntos, centrados na altura do palco', () => {
    expect(sharedCss).toContain('grid-template-rows: 1fr auto auto auto auto auto 1fr;');
    expect(sharedCss).toMatch(
      /"art \."\s*"art cat"\s*"art name"\s*"art pill"\s*"art facts"\s*"art talk"\s*"art \."/,
    );
  });
});

describe('ficha do item — rodada 5 do portão (E6)', () => {
  it('no computador o cartão do item genérico tem a altura do conteúdo e fica centrado na tela (sem branco sobrando)', () => {
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.bag-screen > \.cs-detail:has\(\.dt-art\.is-generic\) \{\s*flex: 0 0 auto;\s*margin-block: auto;/,
    );
  });
});
