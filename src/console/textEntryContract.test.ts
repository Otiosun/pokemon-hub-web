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

  it('o campo em Atkinson 16px; a caixa cabe na tela', () => {
    expect(statesCss).toMatch(/\.cs-entry-field\s*\{[^}]*16px\/[\d.]+ var\(--font-work\)/);
    expect(statesCss).toMatch(/\.cs-entry\s*\{[^}]*max-height: var\(--dialog-room/);
  });
});
