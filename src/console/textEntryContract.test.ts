import { describe, expect, it } from 'vitest';
import entry from './TextEntry.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(['./screens/states.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const statesCss = cssFiles['./screens/states.css'] ?? '';

describe('TextEntry: diálogo do console para digitar', () => {
  it('é um diálogo do console (Tab preso, foco de volta, guarda de 180ms)', () => {
    expect(entry).toContain('useConsoleDialog');
    expect(entry).toContain('aria-modal="true"');
    expect(entry).toContain('data-console-dialog');
    expect(entry).toContain('data-console-back');
    expect(entry).toContain('accepts()');
  });

  it('o campo não é item do cursor (digitar "a", "s", "b" escreve letras)', () => {
    const field = entry.match(/<(input|textarea)\b[^>]*>/gs) ?? [];
    expect(field.length).toBeGreaterThan(0);
    for (const tag of field) expect(tag).not.toContain('data-cursor');
  });

  it('Enter no campo de uma linha = OK; Escape sai do campo sem que a casca o leia', () => {
    expect(entry).toMatch(/key === 'Enter'/);
    expect(entry).toMatch(/key === 'Escape'/);
    expect(entry).toContain('preventDefault()');
  });

  it('B com o campo em foco só sai do campo; só OK e Enter aplicam', () => {
    expect(entry).toContain('document.activeElement === fieldRef.current');
    expect(entry).toMatch(/data-console-back=""\s*onClick=\{back\}/);
    // nenhum clique no campo confirma (nem o de programa, detail 0)
    expect(entry).not.toContain('detail');
    expect(entry).not.toMatch(/<(input|textarea)\b[^>]*onClick/s);
    expect(entry).not.toContain('onClick: ');
  });

  it('R4: o campo na letra do jogo (DotGothic 17px: ≥ 16px, sem zoom no iOS); a caixa cabe na tela', () => {
    expect(statesCss).toMatch(/\.cs-entry-field\s*\{[^}]*17px\/[\d.]+ var\(--font-game\)/);
    expect(statesCss).not.toMatch(/\.cs-entry-field\s*\{[^}]*var\(--font-work\)/);
    expect(statesCss).toMatch(/\.cs-entry\s*\{[^}]*max-height: var\(--dialog-room/);
  });
});
