import { describe, expect, it } from 'vitest';
import contextSource from './ConsoleContext.tsx?raw';
import shellSource from './ConsoleShell.tsx?raw';
import { adjustAxisFor } from './cursorGrid';

const el = (value: string | null) => ({ getAttribute: (_name: string) => value });

describe('adjustAxisFor', () => {
  it('sem o atributo, o cursor sempre se move', () => {
    for (const a of ['up', 'down', 'left', 'right'] as const)
      expect(adjustAxisFor(el(null), a)).toBe('move');
  });

  it('x (ou vazio): esquerda/direita viram tecla sintética, cima/baixo movem', () => {
    for (const v of ['x', '']) {
      expect(adjustAxisFor(el(v), 'left')).toBe('synthetic');
      expect(adjustAxisFor(el(v), 'right')).toBe('synthetic');
      expect(adjustAxisFor(el(v), 'up')).toBe('move');
      expect(adjustAxisFor(el(v), 'down')).toBe('move');
    }
  });

  it('xy: os quatro sentidos viram tecla sintética', () => {
    for (const a of ['up', 'down', 'left', 'right'] as const)
      expect(adjustAxisFor(el('xy'), a)).toBe('synthetic');
  });

  it('x+up (palco da ficha): ◀ ▶ e ▲ viram tecla sintética; ▼ move o cursor para os dados', () => {
    expect(adjustAxisFor(el('x+up'), 'left')).toBe('synthetic');
    expect(adjustAxisFor(el('x+up'), 'right')).toBe('synthetic');
    expect(adjustAxisFor(el('x+up'), 'up')).toBe('synthetic');
    expect(adjustAxisFor(el('x+up'), 'down')).toBe('move');
  });
});

describe('contadores do LCD por tela', () => {
  it('a casca lê minis e o texto fixo aparece só como valor padrão', () => {
    expect(shellSource).toContain('minis');
    expect(shellSource.split('---/386').length - 1).toBe(1);
    // o nível: o conhecido ou nada, nunca "Nv--" (G8)
    expect(shellSource).not.toContain("'Nv--'");
    expect(shellSource).toContain('knownLevelMini()');
  });

  it('portão final, arte 2: sem minis, a casca mostra o que já recebeu; a caixa da direita nunca fica vazia', () => {
    expect(shellSource).toContain('learnFromMinis(minis)');
    expect(shellSource).toContain('minis.left ?? (knownDexMini() || MINIS_DEFAULT.left)');
    expect(shellSource).toMatch(
      /minis\.right \?\? \(knownLevelMini\(\) \|\| \(\s*<img\s+className="cs-mini-icon"/,
    );
    expect(shellSource).toContain('ball-poke.png');
  });

  it('o contexto declara minis e compara por valor', () => {
    expect(contextSource).toContain('minis?: { left?: string; right?: string }');
    expect(contextSource).toContain('minisLeft');
    expect(contextSource).toContain('minisRight');
  });

  it('o handler usa adjustAxisFor', () => {
    expect(shellSource).toContain('adjustAxisFor');
  });
});
