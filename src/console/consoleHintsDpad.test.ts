import { describe, expect, it } from 'vitest';
import shell from './ConsoleShell.tsx?raw';
import context from './ConsoleContext.tsx?raw';
import { isDpadKey, touchVisibleHints } from './consoleHints';

describe('dicas do direcional (E5)', () => {
  it('▲▼ e ▲ ▼ são a mesma tecla do direcional', () => {
    expect(isDpadKey('▲▼')).toBe(true);
    expect(isDpadKey('▲ ▼')).toBe(true);
    expect(isDpadKey('◀▶')).toBe(true);
    expect(isDpadKey('A')).toBe(false);
  });

  it('com o menu aberto, o celular mostra A confirmar e B voltar (o ▲▼ sai primeiro)', () => {
    const shown = touchVisibleHints([
      ['▲▼', 'escolher'],
      ['A', 'confirmar'],
      ['B', 'voltar'],
    ] as const);
    expect(shown.map(([key]) => key)).toEqual(['A', 'B']);
  });
});

describe('▼ "tem mais" na barra de dicas (E1)', () => {
  it('a tela declara more e a casca desenha o ▼ na ponta da barra (nunca no conteúdo)', () => {
    expect(context).toContain('more?: boolean;');
    expect(shell).toContain("const showMore = !titleOn && !menuChrome && chrome?.more === true;");
    expect(shell).toContain('className="cs-hints-more"');
  });
});
