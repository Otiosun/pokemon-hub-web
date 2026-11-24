import { describe, expect, it } from 'vitest';
import appSource from '../App.tsx?raw';
import shellSource from './ConsoleShell.tsx?raw';
import inputSource from './useConsoleInput.ts?raw';
import rotomSource from './RotomDialog.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./console.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const cssSource = cssFiles['./console.css'] ?? '';

describe('casca do console', () => {
  it('envolve as rotas do jogador no console', () => {
    expect(appSource).toContain('<ConsoleShell');
  });

  it('tem a tela e os botões A, B e START', () => {
    expect(shellSource).toContain('id="console-screen"');
    expect(shellSource).toContain('data-console-action="a"');
    expect(shellSource).toContain('data-console-action="b"');
    expect(shellSource).toContain('data-console-action="start"');
  });

  it('tem as seis skins, movimento reduzido e nenhum desfoque', () => {
    expect(cssSource.length).toBeGreaterThan(0);
    for (const s of ['kanto', 'pikachu', 'sombra', 'mare', 'champion', 'perola']) {
      expect(cssSource).toContain(`[data-skin='${s}']`);
    }
    expect(cssSource).toContain('@media (prefers-reduced-motion: reduce)');
    expect(cssSource).not.toMatch(/blur\(|backdrop-filter/);
  });

  it('tecla A/B acesa pela Ajuda não escurece a letra (sem filter nas pílulas) e o Rotom não é lido em dobro', () => {
    const lit = cssSource.slice(cssSource.indexOf("[data-hint='a'] .cs-key-a,"));
    expect(lit.slice(0, lit.indexOf('}'))).not.toContain('filter');
    expect(rotomSource).toContain('A continua');
    // a fala só vai para a região viva, nunca para o nome do botão
    expect(rotomSource).not.toContain(': ${text}`');
  });

  it('K1: a fala do Rotom existe uma vez só para o leitor de tela (o describedby aponta para a própria região viva)', () => {
    // um único span de texto escondido por Rotom: com announce é a região viva; sem announce, um span `hidden`
    const spans = rotomSource.match(/<span className="cs-sr"[^>]*>/g) ?? [];
    expect(spans).toHaveLength(1);
    expect(spans[0]).toContain('id={textId}');
    expect(spans[0]).toContain("aria-live={announce ? 'polite' : undefined}");
    expect(spans[0]).toContain('hidden={!announce}');
    expect(rotomSource).toContain('aria-describedby={textId}');
  });

  it('a skin trocada é anunciada na região viva', () => {
    expect(shellSource).toMatch(/say\(`Skin: /);
  });

  it('segue a rota comprometida pelo App (Ruling 11b), não o window.location', () => {
    expect(appSource).toMatch(/<ConsoleShell section=\{active\} path=\{path\}>/);
    expect(shellSource).not.toMatch(/window\.location\.pathname/);
    expect(shellSource).toContain('path={path}');
  });
});

describe('rodada 3 do portão: casca', () => {
  it('Q8: a trava (ou a peça) também segura A, B e setas do teclado', () => {
    expect(inputSource).toContain('lockHoldsKey(');
    expect(shellSource).toMatch(/heldRef\.current = Boolean\(lock \|\| morph\)/);
    expect(shellSource).toContain('() => heldRef.current');
  });

  it('Q1: com o console montado, o botão da Beyond FM fica no alto, ao lado da lente (nunca no d-pad)', () => {
    expect(cssSource).toMatch(
      /html\.cs-mounted \.beyond-music-player\[data-expanded='false'\]\s*\{[^}]*top:[^}]*bottom: auto/,
    );
    expect(cssSource).toMatch(/html\.cs-mounted \.beyond-music-launcher\s*\{[^}]*width: 44px;[^}]*height: 44px/);
  });
});
